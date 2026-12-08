import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';
import { RIBBON_VS, RIBBON_FS, DUST_VS, DUST_FS, DROP_VS, DROP_FS, FinishShader } from './shaders.js';

/* ---------------------------------------------------------------------------
   The wallpaper as a real 3D scene: silk-like ribbons swept along 3D curves,
   lit and twisting, with embers drifting through and a drop of liquid glass
   that follows the cursor and refracts everything behind it. One fixed canvas
   sits behind the page; the hero and the closing scene are windows onto it,
   each with its own camera shot.
   --------------------------------------------------------------------------- */

const FOV = 30;
const CAM_Z = 13;
const DROP_Z = 2.2;
const BG_LIGHT = new THREE.Color('#faf6f1');
const BG_DARK = new THREE.Color('#000000');

/* Ribbon layout in viewport-relative units: x, y in -1..1 of the visible half-width and
   half-height at z = 0; z in world units. Widths are fractions of the half-height. */
const ARC = [[-1.3, 0.62], [-0.62, 0.98], [0.08, 1.02], [0.58, 0.74], [0.9, 0.22], [1.06, -0.42], [1.2, -1.3]];
const ARC_CENTRE = [0.32, -0.3];
const BUNDLE = [
  /* outer to inner: white-hot and yellow down to crimson */
  { k: 0.0, z: 0.7, width: 0.2, edge: '#ff8a00', core: '#ffd23f', hot: '#fff4dc', alpha: 1, twist: [0.25, 0.9, 7.0, 0.32], wave: [0.16, 5.0, 0.55], phase: 0.0 },
  { k: 0.13, z: 0.3, width: 0.24, edge: '#f04a00', core: '#ffa21f', hot: '#ffe2b0', alpha: 1, twist: [-0.2, 1.1, 6.0, 0.27], wave: [0.18, 4.4, 0.5], phase: 1.3 },
  { k: 0.26, z: -0.1, width: 0.22, edge: '#c8160f', core: '#ff5a14', hot: '#ffc69a', alpha: 1, twist: [0.35, 1.0, 5.2, 0.3], wave: [0.2, 4.8, 0.46], phase: 2.6 },
  { k: 0.39, z: -0.5, width: 0.24, edge: '#7c0912', core: '#e3171f', hot: '#ff9c7a', alpha: 0.96, twist: [-0.3, 1.2, 6.5, 0.24], wave: [0.2, 4.0, 0.42], phase: 3.9 },
  { k: 0.52, z: -0.9, width: 0.26, edge: '#3d0409', core: '#a50d18', hot: '#ff7a5a', alpha: 0.92, twist: [0.2, 0.95, 5.6, 0.22], wave: [0.22, 3.6, 0.38], phase: 5.1 },
  /* a wide, dim band far behind, for depth */
  { k: -0.14, z: -4.2, width: 0.5, edge: '#1a0204', core: '#6e1208', hot: '#ff8a3d', alpha: 0.32, twist: [0.0, 0.5, 3.0, 0.12], wave: [0.3, 2.4, 0.2], phase: 0.7 }
];
const TEAL = {
  pts: [[-0.4, -1.35, 1.3], [0.12, -0.82, 1.6], [0.6, -0.42, 1.35], [0.98, -0.16, 1.05], [1.35, 0.0, 0.8]],
  z: 1.4, width: 0.016, edge: '#0a8f86', core: '#3ff2dd', hot: '#d8fffa', alpha: 1.0, twist: [0.0, 0.3, 4.0, 0.3], wave: [0.05, 5.0, 0.6], phase: 0.4, glow: 1.6
};
const MAGENTA = {
  pts: [[0.8, 1.38, 0.7], [0.87, 0.58, 1.25], [0.8, -0.2, 1.1], [0.88, -0.82, 0.9], [0.97, -1.4, 0.6]],
  z: 1.1, width: 0.17, edge: '#4f1bd6', core: '#ff2f8f', hot: '#ffc2e4', alpha: 0.95, twist: [0.4, 1.25, 5.0, 0.35], wave: [0.12, 4.0, 0.5], phase: 2.2
};

/* Camera shots (positions in world units). */
const SHOTS = {
  hero: { pos: [0, 0, CAM_Z], look: [0, 0, 0] },
  heroEnd: { pos: [0.3, -1.0, CAM_Z - 2.2], look: [0.2, 0.9, 0] },
  closeStart: { pos: [3.4, -2.6, CAM_Z - 1.0], look: [0.9, 0.6, -0.5] },
  closeEnd: { pos: [2.2, -1.4, CAM_Z - 0.4], look: [0.7, 0.35, -0.5] }
};

function ribbonGeometry(points, segs, across) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const centers = curve.getSpacedPoints(segs);
  const pos = new Float32Array((segs + 1) * (across + 1) * 3);
  const tan = new Float32Array((segs + 1) * (across + 1) * 3);
  const rib = new Float32Array((segs + 1) * (across + 1) * 2);
  let v = 0;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const T = curve.getTangentAt(Math.min(0.9999, Math.max(0.0001, t)));
    for (let j = 0; j <= across; j++) {
      pos.set([centers[i].x, centers[i].y, centers[i].z], v * 3);
      tan.set([T.x, T.y, T.z], v * 3);
      rib.set([t, (j / across) * 2 - 1], v * 2);
      v++;
    }
  }
  const idx = [];
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < across; j++) {
      const a = i * (across + 1) + j, b = a + across + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aTangent', new THREE.BufferAttribute(tan, 3));
  g.setAttribute('aRib', new THREE.BufferAttribute(rib, 2));
  g.setIndex(idx);
  return g;
}

/* Renders the ribbons into a texture the glass drop can refract, copies that into the
   composer's buffer, then draws the drop on top. */
class SceneWithGlassPass extends Pass {
  constructor(scene, dropScene, camera) {
    super();
    this.scene = scene;
    this.dropScene = dropScene;
    this.camera = camera;
    this.needsSwap = false;
    this.rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    this.copy = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(CopyShader.uniforms),
      vertexShader: CopyShader.vertexShader,
      fragmentShader: CopyShader.fragmentShader,
      depthTest: false, depthWrite: false
    }));
    this.copy.material.uniforms.tDiffuse.value = this.rt.texture;
  }
  setSize(w, h) { this.rt.setSize(w, h); }
  render(renderer, writeBuffer, readBuffer) {
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.rt);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(readBuffer);
    renderer.clear();
    this.copy.render(renderer);
    renderer.render(this.dropScene, this.camera);
    renderer.autoClear = auto;
  }
  dispose() { this.rt.dispose(); this.copy.dispose(); }
}

export function startScene(canvas, opts = {}) {
  const root = document.documentElement;
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isDark = () => root.dataset.theme === 'dark';
  const panel = document.getElementById('panel');
  const hero = document.getElementById('top');
  const close = document.getElementById('contact');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const small = () => Math.min(window.innerWidth, window.innerHeight) < 700;
  let maxPR = Math.min(window.devicePixelRatio || 1, small() ? 1.5 : 1.75);
  renderer.setPixelRatio(maxPR);

  const scene = new THREE.Scene();
  const dropScene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80);
  camera.position.set(0, 0, CAM_Z);

  const S = {
    time: 8, light: isDark() ? 0 : 1, halfW: 1, halfH: CAM_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2)),
    mouse: new THREE.Vector3(9, 9, 0), mouseVel: new THREE.Vector2(), mouseAmt: 0,
    ptr: { x: 0, y: 0, active: false, nx: 0, ny: 0, last: 0 }, par: new THREE.Vector2(),
    ripples: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -99, 0)), rip: 0,
    drop: { pos: new THREE.Vector3(), vel: new THREE.Vector3(), wobble: 0, placed: false, holdUntil: 0 },
    shot: 'hero', visible: true
  };
  const color = (hex) => new THREE.Color(hex);
  const shared = {
    uTime: { value: S.time }, uLight: { value: S.light },
    uMouse: { value: S.mouse }, uMouseVel: { value: S.mouseVel }, uMouseAmt: { value: 0 }, uMouseR: { value: 1.4 },
    uRipples: { value: S.ripples },
    uKey: { value: new THREE.Vector3(0.35, 0.85, 0.55) }, uFog: { value: new THREE.Vector2(14, 22) }
  };

  /* ---------- ribbons ---------- */
  const ribbons = [];
  function ribbonMaterial(def) {
    return new THREE.ShaderMaterial({
      vertexShader: RIBBON_VS, fragmentShader: RIBBON_FS,
      uniforms: {
        ...shared,
        uWidth: { value: 1 },
        uTwist: { value: new THREE.Vector4(...def.twist) },
        uWave: { value: new THREE.Vector3(...def.wave) },
        uPhase: { value: def.phase },
        uEdge: { value: color(def.edge) }, uCore: { value: color(def.core) }, uHot: { value: color(def.hot) },
        uAlpha: { value: def.alpha }, uGlow: { value: 1 }
      },
      transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor
    });
  }
  function addRibbon(def, pointsFn, glow = 1.25) {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), ribbonMaterial(def));
    mesh.frustumCulled = false;
    mesh.userData = { def, pointsFn, glow };
    scene.add(mesh);
    ribbons.push(mesh);
  }
  BUNDLE.forEach((def) => addRibbon(def, (W, H) => ARC.map(([x, y], i) => {
    const s = 1 - def.k;
    const px = ARC_CENTRE[0] + (x - ARC_CENTRE[0]) * s;
    const py = ARC_CENTRE[1] + (y - ARC_CENTRE[1]) * s;
    const bulge = Math.sin((i / (ARC.length - 1)) * Math.PI) * 0.9;
    return [px * W, py * H, def.z + bulge];
  }), def.z < -3 ? 0.8 : 1.15));
  addRibbon(MAGENTA, (W, H) => MAGENTA.pts.map(([x, y, z]) => [x * W, y * H, z]), 1.15);
  addRibbon(TEAL, (W, H) => TEAL.pts.map(([x, y, z]) => [x * W, y * H, z]), TEAL.glow);
  /* Back to front, so the solid light-mode bands layer correctly. */
  ribbons.sort((a, b) => a.userData.def.z - b.userData.def.z).forEach((m, i) => { m.renderOrder = i; });

  function layoutRibbons() {
    const W = S.halfW, H = S.halfH;
    const narrow = Math.min(1, Math.max(0.55, (W / H) / 1.5));
    const segs = small() ? 200 : 300;
    ribbons.forEach((m) => {
      const { def, pointsFn } = m.userData;
      m.geometry.dispose();
      m.geometry = ribbonGeometry(pointsFn(W, H), segs, def.width < 0.05 ? 2 : 14);
      m.material.uniforms.uWidth.value = def.width * H * narrow * 0.72; /* half-width */
    });
  }

  /* ---------- dust ---------- */
  const DUST_N = small() ? 220 : 420;
  const dustGeo = new THREE.BufferGeometry();
  const dPos = new Float32Array(DUST_N * 3), dSeed = new Float32Array(DUST_N * 4);
  for (let i = 0; i < DUST_N; i++) {
    dPos.set([(Math.random() * 2 - 1), (Math.random() * 2 - 1), Math.random() * 7 - 4.5], i * 3);
    dSeed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos.slice(), 3));
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dSeed, 4));
  const dustMat = new THREE.ShaderMaterial({
    vertexShader: DUST_VS, fragmentShader: DUST_FS,
    uniforms: { uTime: shared.uTime, uLight: shared.uLight, uSize: { value: 60 }, uBox: { value: new THREE.Vector3(1, 1, 1) }, uColor: { value: color('#ff9a3d') } },
    transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  dust.renderOrder = 50;
  scene.add(dust);
  function layoutDust() {
    const W = S.halfW * 1.35, H = S.halfH * 1.35;
    const p = dustGeo.attributes.position;
    for (let i = 0; i < DUST_N; i++) { p.array[i * 3] = dPos[i * 3] * W; p.array[i * 3 + 1] = dPos[i * 3 + 1] * H; }
    p.needsUpdate = true;
    dustMat.uniforms.uBox.value.set(W, H, 1);
    dustMat.uniforms.uSize.value = 26 * renderer.getPixelRatio() * (canvas.clientHeight / 900);
  }

  /* ---------- glass drop ---------- */
  const dropMat = new THREE.ShaderMaterial({
    vertexShader: DROP_VS, fragmentShader: DROP_FS,
    uniforms: {
      uTime: shared.uTime, uLight: shared.uLight, uWobble: { value: 0 }, uVel: { value: new THREE.Vector3() },
      uScene: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uRadius: { value: new THREE.Vector2(0.1, 0.1) },
      uBg: { value: BG_LIGHT.clone() }
    }
  });
  const drop = new THREE.Mesh(new THREE.IcosahedronGeometry(1, small() ? 18 : 28), dropMat);
  drop.frustumCulled = false;
  dropScene.add(drop);
  let dropR = 0.6;

  /* ---------- post ---------- */
  const composer = new EffectComposer(renderer);
  const scenePass = new SceneWithGlassPass(scene, dropScene, camera);
  dropMat.uniforms.uScene.value = scenePass.rt.texture;
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.85, 0.55, 0.6);
  const finish = new ShaderPass(FinishShader);
  finish.uniforms.uRes.value = new THREE.Vector2(1, 1);
  composer.addPass(scenePass);
  composer.addPass(bloom);
  composer.addPass(finish);

  /* ---------- size ---------- */
  let lastAspect = 0;
  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    S.halfW = S.halfH * camera.aspect;
    const pr = renderer.getPixelRatio();
    dropMat.uniforms.uRes.value.set(w * pr, h * pr);
    finish.uniforms.uRes.value.set(w * pr, h * pr);
    dropR = S.halfH * 0.155 * Math.min(1, Math.max(0.7, camera.aspect));
    if (Math.abs(camera.aspect - lastAspect) / (lastAspect || 1) > 0.04) {
      lastAspect = camera.aspect;
      layoutRibbons();
    }
    layoutDust();
    if (!S.drop.placed) placeDropAtRest(true);
    needsFrame = true;
  }

  /* ---------- interaction ---------- */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hit = new THREE.Vector3();
  function planeAt(z, x, y, out) {
    ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const t = (z - ray.ray.origin.z) / ray.ray.direction.z;
    return out.copy(ray.ray.direction).multiplyScalar(t).add(ray.ray.origin);
  }
  /* Is the point (client px) over a part of the canvas the page isn't covering? */
  function overScene(y) {
    const r = panel.getBoundingClientRect();
    return y < r.top || y > r.bottom;
  }
  /* Where the drop settles when nobody is steering it, as a fraction of the viewport. */
  function restTarget(out) {
    const tall = camera.aspect < 0.9;
    const [fx, fy] = S.shot === 'hero' ? (tall ? [0.74, 0.28] : [0.8, 0.46]) : (tall ? [0.74, 0.3] : [0.78, 0.4]);
    return planeAt(DROP_Z, fx * window.innerWidth, fy * window.innerHeight, out);
  }
  function placeDropAtRest(snap) {
    restTarget(S.drop.pos);
    if (snap) S.drop.vel.set(0, 0, 0);
    S.drop.placed = true;
  }

  window.addEventListener('pointermove', (e) => {
    S.ptr.x = e.clientX; S.ptr.y = e.clientY;
    S.ptr.nx = (e.clientX / window.innerWidth) * 2 - 1;
    S.ptr.ny = -(e.clientY / window.innerHeight) * 2 + 1;
    S.ptr.active = e.pointerType === 'mouse' ? overScene(e.clientY) : S.ptr.active;
    S.ptr.last = performance.now();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { S.ptr.active = false; });
  window.addEventListener('pointerdown', (e) => {
    if (reduced() || !overScene(e.clientY)) return;
    if (e.target instanceof Element && e.target.closest('a, button, input, dialog, .dock, .nav, .pop')) return;
    S.ptr.x = e.clientX; S.ptr.y = e.clientY;
    if (e.pointerType !== 'mouse') { S.ptr.active = true; S.drop.holdUntil = performance.now() + 2600; }
    planeAt(0, e.clientX, e.clientY, hit);
    const r = S.ripples[S.rip++ % 4];
    r.set(hit.x, hit.y, S.time, 1);
    S.drop.wobble = Math.min(1.4, S.drop.wobble + 0.9);
    S.drop.vel.z += 2.5;
  }, { passive: true });

  /* ---------- theme ---------- */
  function applyLight(l) {
    shared.uLight.value = l;
    const bg = BG_DARK.clone().lerp(BG_LIGHT, l);
    renderer.setClearColor(bg, 1);
    dropMat.uniforms.uBg.value.copy(BG_LIGHT);
    ribbons.forEach((m) => {
      const g = m.userData.glow;
      m.material.uniforms.uGlow.value = THREE.MathUtils.lerp(g, 1.0, l);
    });
    bloom.strength = THREE.MathUtils.lerp(0.6, 0.1, l);
    bloom.radius = THREE.MathUtils.lerp(0.45, 0.3, l);
    bloom.threshold = THREE.MathUtils.lerp(0.72, 0.97, l);
    finish.uniforms.uLight.value = l;
    dustMat.uniforms.uColor.value.set(l > 0.5 ? '#d9480f' : '#ff9a3d');
  }
  applyLight(S.light);
  document.addEventListener('theme-change', () => { needsFrame = true; });

  /* ---------- loop ---------- */
  const tmp = new THREE.Vector3();
  const look = new THREE.Vector3();
  const camPos = new THREE.Vector3(0, 0, CAM_Z);
  const camLook = new THREE.Vector3();
  const lerp3 = (a, b, k, out) => out.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
  const smooth = (x) => x * x * (3 - 2 * x);
  let needsFrame = true;
  let last = performance.now();
  let frames = 0, slowFrames = 0, started = false;

  function frame(now) {
    const real = Math.min(0.25, (now - last) / 1000);
    last = now;
    const dt = Math.min(0.05, real);

    /* Which window onto the scene is open, and how far through it are we? */
    const pr = panel.getBoundingClientRect();
    const vh = window.innerHeight;
    const heroOpen = pr.top > 0;
    const closeOpen = pr.bottom < vh;
    S.visible = (heroOpen || closeOpen) && !document.hidden;
    const shot = heroOpen ? 'hero' : 'close';
    if (shot !== S.shot) { S.shot = shot; S.drop.placed = false; }

    const target = isDark() ? 0 : 1;
    const lightMoving = Math.abs(target - S.light) > 0.001;
    if (lightMoving) {
      S.light += (target - S.light) * (1 - Math.exp(-real * 5));
      if (Math.abs(target - S.light) < 0.002) S.light = target;
      applyLight(S.light);
    }
    if (!S.visible) return;
    const still = reduced();
    if (still && !needsFrame && !lightMoving) return;
    needsFrame = false;

    if (!still) S.time += dt;
    shared.uTime.value = S.time;

    /* Camera: the hero shot dollies and tilts as you scroll; the closing shot slides in as it is revealed. */
    let k;
    if (S.shot === 'hero') {
      k = still ? 0 : smooth(Math.min(1, Math.max(0, -hero.getBoundingClientRect().top / Math.max(1, hero.offsetHeight))));
      lerp3(SHOTS.hero.pos, SHOTS.heroEnd.pos, k, camPos);
      lerp3(SHOTS.hero.look, SHOTS.heroEnd.look, k, camLook);
    } else {
      k = still ? 1 : smooth(Math.min(1, Math.max(0, (vh - pr.bottom) / vh)));
      lerp3(SHOTS.closeStart.pos, SHOTS.closeEnd.pos, k, camPos);
      lerp3(SHOTS.closeStart.look, SHOTS.closeEnd.look, k, camLook);
    }
    /* Parallax: the camera drifts a little toward the cursor. */
    const pk = 1 - Math.exp(-dt * 2.5);
    S.par.x += ((still ? 0 : S.ptr.nx) * 0.45 - S.par.x) * pk;
    S.par.y += ((still ? 0 : S.ptr.ny) * 0.3 - S.par.y) * pk;
    camera.position.set(camPos.x + S.par.x, camPos.y + S.par.y, camPos.z);
    camera.lookAt(camLook);
    camera.updateMatrixWorld();

    /* Cursor on the ribbon plane, with velocity for the drag. */
    const active = !still && (S.ptr.active || now < S.drop.holdUntil) && overScene(S.ptr.y);
    if (active) {
      planeAt(0, S.ptr.x, S.ptr.y, tmp);
      const vx = (tmp.x - S.mouse.x) / Math.max(dt, 1e-3), vy = (tmp.y - S.mouse.y) / Math.max(dt, 1e-3);
      S.mouseVel.x += (THREE.MathUtils.clamp(vx, -12, 12) * 0.06 - S.mouseVel.x) * 0.2;
      S.mouseVel.y += (THREE.MathUtils.clamp(vy, -12, 12) * 0.06 - S.mouseVel.y) * 0.2;
      S.mouse.copy(tmp);
    } else {
      S.mouseVel.multiplyScalar(0.9);
    }
    S.mouseAmt += ((active ? 1 : 0) - S.mouseAmt) * (1 - Math.exp(-dt * 4));
    shared.uMouseAmt.value = S.mouseAmt;
    shared.uMouseR.value = S.halfH * 0.42;

    /* The drop: a damped spring toward the cursor (or its resting place). */
    const d = S.drop;
    if (!d.placed) placeDropAtRest(true);
    if (active) planeAt(DROP_Z, S.ptr.x, S.ptr.y, look); else restTarget(look);
    if (still) { d.pos.copy(look); d.vel.set(0, 0, 0); }
    else {
      const stiff = 26, damp = 6.5;
      tmp.copy(look).sub(d.pos).multiplyScalar(stiff).addScaledVector(d.vel, -damp);
      d.vel.addScaledVector(tmp, dt);
      d.pos.addScaledVector(d.vel, dt);
      d.wobble += (Math.min(1, d.vel.length() * 0.06) - d.wobble) * (1 - Math.exp(-dt * 1.5));
    }
    drop.position.copy(d.pos);
    drop.scale.setScalar(dropR);
    dropMat.uniforms.uVel.value.copy(d.vel).multiplyScalar(1 / Math.max(0.3, dropR * 3));
    dropMat.uniforms.uWobble.value = d.wobble;
    /* Projected radius, so refraction scales with the drop on screen. */
    const dist = camera.position.distanceTo(d.pos);
    const ry = dropR / (dist * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    dropMat.uniforms.uRadius.value.set(ry * 0.5 / camera.aspect, ry * 0.5);

    finish.uniforms.uTime.value = S.time;
    composer.render(dt);

    if (!started) {
      started = true;
      root.classList.add('gl-on');
    }

    /* Keep the frame rate: step resolution down if frames run long. */
    if (!still) {
      frames++;
      if (real > 0.028) slowFrames++;
      if (frames >= 90) {
        if (slowFrames > 45 && renderer.getPixelRatio() > 0.85) {
          renderer.setPixelRatio(Math.max(0.75, renderer.getPixelRatio() - 0.25));
          resize();
        }
        frames = 0; slowFrames = 0;
      }
    }
  }

  let raf = 0;
  const loop = (now) => { raf = requestAnimationFrame(loop); frame(now); };
  resize();
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 120); });
  window.addEventListener('scroll', () => { needsFrame = true; }, { passive: true });
  raf = requestAnimationFrame(loop);

  return {
    stop() { cancelAnimationFrame(raf); renderer.dispose(); },
    debug: () => ({ pr: renderer.getPixelRatio(), shot: S.shot, light: S.light, visible: S.visible, drop: d2(S.drop.pos) })
  };
}
const d2 = (v) => [v.x.toFixed(2), v.y.toFixed(2), v.z.toFixed(2)];
