import '@fontsource/cormorant-garamond/latin-300.css';
import '@fontsource/cormorant-garamond/latin-300-italic.css';
import '@fontsource/cormorant-garamond/latin-400.css';
import '@fontsource/jost/latin-300.css';
import '@fontsource/jost/latin-400.css';
import './style.css';

import * as THREE from 'three';
import gsap from 'gsap';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createFlower } from './flower.js';
import { createAmbient, createBurst } from './particles.js';
import { createAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const mobile = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 700;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const motion = reduce ? 0.25 : 1;

// Animation state driven by the GSAP timeline
const S = { reveal: 0, stem: 0, bud: 0, bloom: 0, cam: 0 };
let pulse = 0;

const canvas = $('scene');
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
} catch {
  renderer = null;
}

const fallback = $('fallback');
fallback.querySelectorAll('.fb-bloom span').forEach((s, i) => s.style.setProperty('--i', i));

const audio = createAudio();
let three = null;

if (renderer) three = setupScene();
else document.body.classList.add('nogl');

function setupScene() {
  const maxDpr = mobile ? 1.75 : 2;
  renderer.setPixelRatio(Math.min(devicePixelRatio, maxDpr));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const bg = document.createElement('canvas');
  bg.width = bg.height = 512;
  const g = bg.getContext('2d');
  const grad = g.createRadialGradient(256, 230, 10, 256, 256, 400);
  grad.addColorStop(0, '#24123a');
  grad.addColorStop(0.45, '#0e0819');
  grad.addColorStop(1, '#030207');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  const bgTex = new THREE.CanvasTexture(bg);
  bgTex.colorSpace = THREE.SRGBColorSpace;
  scene.background = bgTex;

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.25;

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);

  scene.add(new THREE.HemisphereLight(0x9fb4ff, 0x2a0e22, 0.35));
  const key = new THREE.DirectionalLight(0xffe6ef, 2.8);
  key.position.set(3, 6, 6);
  key.target.position.set(0, 1.4, 0.8);
  key.castShadow = true;
  key.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xff4f9a, 2.2);
  rim.position.set(-5, 3, -4);
  scene.add(rim);
  const rim2 = new THREE.DirectionalLight(0x7cffc4, 0.7);
  rim2.position.set(5, 0, -3);
  scene.add(rim2);

  const flower = createFlower({ mobile });
  scene.add(flower.root);

  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 256;
  const gg = glowCanvas.getContext('2d');
  const gr = gg.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,140,190,0.9)');
  gr.addColorStop(0.4, 'rgba(255,90,160,0.3)');
  gr.addColorStop(1, 'rgba(255,60,140,0)');
  gg.fillStyle = gr;
  gg.fillRect(0, 0, 256, 256);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(glowCanvas), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })
  );
  glow.scale.setScalar(8);
  glow.position.copy(flower.headLocal).add(new THREE.Vector3(0, 0.2, -1.8));
  flower.root.add(glow);

  const ambient = createAmbient(mobile ? 260 : 520);
  scene.add(ambient.points);
  const burst = createBurst(mobile ? 600 : 1000);
  scene.add(burst.points);
  ambient.uniforms.uMotion.value = motion;

  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: mobile ? 2 : 4 })
  );
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.7, 0.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const view = { fit: 10, lookFinal: 0.1 };
  let dprCap = maxDpr;
  function resize() {
    const w = innerWidth;
    const h = innerHeight;
    const dpr = Math.min(devicePixelRatio, dprCap);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const th = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const portrait = camera.aspect < 0.9;
    view.fit = Math.max(3.5 / th, 2.1 / (th * camera.aspect));
    view.lookFinal = portrait ? 0.35 : 0.15;
    ambient.uniforms.uPx.value = dpr;
    burst.uniforms.uPx.value = dpr;
  }
  addEventListener('resize', resize);
  resize();

  const target = new THREE.Vector2();
  const pointer = new THREE.Vector2();
  addEventListener('pointermove', (e) => {
    if (reduce) return;
    target.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  });

  const raycaster = new THREE.Raycaster();
  const hitSphere = new THREE.Sphere(new THREE.Vector3(), 1.9);
  const hitPoint = new THREE.Vector3();
  canvas.addEventListener('pointerdown', (e) => {
    if (S.bloom < 0.6) return;
    raycaster.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera);
    hitSphere.center.copy(flower.getHeadWorld());
    if (raycaster.ray.intersectSphere(hitSphere, hitPoint)) {
      burst.emit(hitPoint, mobile ? 90 : 150, clock.elapsedTime, 1);
      burst.emit(hitSphere.center, mobile ? 60 : 100, clock.elapsedTime, 1.4);
      pulse = 1.2;
      audio.chime();
      gsap.to(hint, { opacity: 0, duration: 0.6 });
    }
  });

  const clock = new THREE.Clock();
  let slow = 0;
  let frames = 0;
  let level = 0;

  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    pulse *= Math.exp(-dt * 2.2);
    const k = 1 - Math.exp(-dt * 3.5);
    pointer.lerp(target, k);

    flower.update(S, t, pulse, motion);
    flower.root.rotation.y = pointer.x * 0.55 + Math.sin(t * 0.2) * 0.1 * motion;
    flower.root.rotation.x = pointer.y * 0.1;

    const c = S.cam;
    const dist = THREE.MathUtils.lerp(view.fit * 0.62, view.fit, c) * (1 + Math.sin(t * 0.3) * 0.008 * motion);
    const lookY = THREE.MathUtils.lerp(-1.9, view.lookFinal, c);
    camera.position.set(pointer.x * 0.5, lookY + 0.5 - pointer.y * 0.3, dist);
    camera.lookAt(pointer.x * 0.1, lookY, 0);

    glow.material.opacity = S.bloom * 0.22 + pulse * 0.12;
    glow.scale.setScalar(7 + pulse * 1.2);
    ambient.uniforms.uTime.value = t;
    ambient.uniforms.uReveal.value = S.reveal;
    burst.uniforms.uTime.value = t;
    bloom.strength = 0.24 + S.bloom * 0.1 + pulse * 0.12;

    composer.render();

    // Step quality down if frames run slow
    if (S.bloom > 0.1 && level < 2) {
      frames++;
      slow += dt > 0.032 ? 1 : 0;
      if (frames >= 90) {
        if (slow > 45) {
          level++;
          if (level === 1) {
            dprCap = 1;
            resize();
          } else bloom.enabled = false;
        }
        frames = slow = 0;
      }
    }
  });

  return { flower };
}

// UI timeline
function splitWords(el) {
  const words = el.textContent.trim().split(' ');
  el.textContent = '';
  return words.map((w, i) => {
    const s = document.createElement('span');
    s.className = 'word';
    s.textContent = i < words.length - 1 ? w + ' ' : w;
    el.appendChild(s);
    return s;
  });
}

const tagWords = splitWords($('tagline'));
const finalWords = splitWords($('final'));
const hint = $('hint');

const tl = gsap.timeline({ paused: true });
tl.to(S, { reveal: 1, duration: 3.5, ease: 'power1.out' }, 0.3)
  .to($('skip'), { autoAlpha: 0.8, duration: 1 }, 2.5)
  .to(S, { stem: 1, duration: 5, ease: 'power2.inOut' }, 1.6)
  .to(S, { cam: 0.6, duration: 5.5, ease: 'sine.inOut' }, 1.6)
  .to(S, { bud: 1, duration: 2.4, ease: 'power2.out' }, 6.2)
  .to(S, { bloom: 1, duration: 8, ease: 'sine.inOut' }, 8.6)
  .to(S, { cam: 1, duration: 8.5, ease: 'sine.inOut' }, 7.2)
  .from(tagWords, { opacity: 0, y: 18, filter: 'blur(10px)', duration: 1.5, stagger: 0.14, ease: 'power2.out' }, 12.5)
  .from(finalWords, { opacity: 0, y: 22, filter: 'blur(12px)', duration: 1.6, stagger: 0.16, ease: 'power2.out' }, 16.4)
  .to($('skip'), { autoAlpha: 0, duration: 0.6 }, 16)
  .to($('replay'), { autoAlpha: 1, duration: 1.2 }, 18.4)
  .to(hint, { opacity: 1, duration: 1.2 }, 18.4);

function play() {
  fallback.classList.remove('on');
  void fallback.offsetWidth;
  fallback.classList.add('on');
  tl.timeScale(1).restart();
}

$('skip').addEventListener('click', () => tl.timeScale(7));
$('replay').addEventListener('click', play);

const soundBtn = $('sound');
soundBtn.addEventListener('click', async () => {
  const on = await audio.toggle();
  soundBtn.setAttribute('aria-pressed', String(on));
  soundBtn.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on');
});
document.addEventListener('visibilitychange', () => audio.setHidden(document.hidden));

if (reduce) {
  fallback.classList.add('on');
  tl.progress(1, false).pause();
} else {
  play();
}
