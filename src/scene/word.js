import * as THREE from 'three';
import { WORD_VS, WORD_FS } from './shaders.js';
import { textSDF, sampleSDF } from './sdf.js';

/* ---------------------------------------------------------------------------
   SURYA in liquid glass, floating in front of the ribbons in the hero shot.

   The letters are a distance field ray-marched in WORD_FS. Here they are laid
   out, and brought to life: they float and breathe, the word turns a little
   toward the cursor, a letter under the cursor lifts and swells, a click makes
   it jump and sends a wave through the glass, and the word can be grabbed and
   turned (it springs back when let go).
   --------------------------------------------------------------------------- */

const TEXT = 'SURYA';
const FAMILY = '"SF Pro Display", -apple-system, BlinkMacSystemFont, Inter, "Helvetica Neue", Arial, sans-serif';
const SIZE = 200; /* px the field is drawn at */
const PAD = 64;
const Z = 2.0; /* world depth: in front of every ribbon */
const LIFT_MAX = 34; /* px a letter may move, inside the marching box */
/* How close (field px) the cursor must come to the glass to grab it, and to let go. */
const NEAR_IN = 16, NEAR_OUT = 26;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (x) => x * x * (3 - 2 * x);
function spring(x, v, to, k, c, dt) {
  v += ((to - x) * k - v * c) * dt;
  return [x + v * dt, v];
}

export function createGlassWord({ camera, renderer, canvas, shared, S, sceneTexture, CAM_Z, FOV, overScene, reduced, kick }) {
  const root = document.documentElement;
  const scene = new THREE.Scene();
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const inv = new THREE.Matrix4();
  const rotM = new THREE.Matrix4();
  const local = new THREE.Ray();
  const cur = new THREE.Vector3();
  let res = [1, 1];

  const W = {
    ready: false, mesh: null, field: null, u: null, fade: 0, hidden: false,
    inkW: 1, inkH: 1, letters: [], gaps: [],
    base: new THREE.Vector3(), scale: 1, restYaw: 0, restPitch: 0,
    L: Array.from({ length: TEXT.length }, () => ({ y: 0, vy: 0, z: 0, vz: 0, s: 0, vs: 0, a: 0, va: 0 })),
    hover: -1, over: false,
    bulge: new THREE.Vector4(0, 0, 0, 74), bulgeV: 0,
    look: new THREE.Vector2(), lookV: new THREE.Vector2(),
    drag: null, dy: 0, dp: 0, vdy: 0, vdp: 0, pdy: 0, pdp: 0,
    wob: new THREE.Vector4(0, -99, 0, 0)
  };

  /* ---------- build ---------- */
  async function build() {
    try {
      await Promise.race([document.fonts.load(`800 ${SIZE}px Inter`), new Promise((r) => setTimeout(r, 2500))]);
    } catch (e) { /* draw with whatever font is there */ }
    const f = textSDF(TEXT, { family: FAMILY, weight: 800, size: SIZE, spacing: SIZE * 0.045, pad: PAD, maxIn: 48, maxOut: PAD, soften: 4 });
    W.field = f;

    const half = new Uint16Array(f.data.length);
    for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(f.data[i]);
    const tex = new THREE.DataTexture(half, f.width, f.height, THREE.RedFormat, THREE.HalfFloatType);
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.unpackAlignment = 1;
    tex.needsUpdate = true;

    /* Round the glass fully over the thickest stroke, so every letter is an inflated tube. */
    let deepest = 0;
    for (let i = 0; i < f.data.length; i++) deepest = Math.min(deepest, f.data[i]);
    const R = Math.min(-deepest * 0.9, 30), H = R;

    W.inkW = f.ink.x1 - f.ink.x0;
    W.inkH = f.ink.y1 - f.ink.y0;
    const toLocal = (x) => x - f.width / 2;
    W.letters = f.letters.map((l) => ({ cx: toLocal(l.cx), x0: toLocal(l.x0), x1: toLocal(l.x1) }));
    W.gaps = W.letters.slice(0, -1).map((l, i) => (l.x1 + W.letters[i + 1].x0) / 2);

    const depth = H + LIFT_MAX + 12;
    W.u = {
      uSDF: { value: tex }, uScene: { value: sceneTexture },
      uTex: { value: new THREE.Vector2(f.width, f.height) },
      uBox: { value: new THREE.Vector3(f.width / 2, f.height / 2, depth) },
      uCam: { value: new THREE.Vector3() }, uRot: { value: new THREE.Matrix3() },
      uRes: { value: new THREE.Vector2(...res) }, uPx: { value: 1 },
      uTime: shared.uTime, uLight: shared.uLight,
      uShape: { value: new THREE.Vector2(H, R) },
      uLet: { value: W.L.map(() => new THREE.Vector4()) },
      uLetC: { value: W.letters.map((l, i) => new THREE.Vector3(l.cx, 0, W.gaps[i] ?? 1e5)) },
      uBulge: { value: W.bulge }, uWob: { value: W.wob },
      uRefr: { value: new THREE.Vector2(0.02, 0.02) }, uAlpha: { value: 0 }
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: WORD_VS, fragmentShader: WORD_FS, uniforms: W.u,
      transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor
    });
    W.mesh = new THREE.Mesh(new THREE.BoxGeometry(f.width, f.height, depth * 2), mat);
    W.mesh.rotation.order = 'YXZ';
    W.mesh.frustumCulled = false;
    W.mesh.visible = false;
    scene.add(W.mesh);
    W.ready = true;
    layout();
    kick();
  }

  /* ---------- layout ----------
     Wide screens: low and to the right of the hero copy. Narrow ones: in the open band
     between the nav and the copy if there is room for it (tablets), otherwise left out (phones),
     since there it would sit behind the copy. */
  function layout() {
    if (!W.ready) return;
    const hh = (CAM_Z - Z) * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const hw = hh * camera.aspect;
    const wide = camera.aspect >= 1.15;
    const worldW = wide ? Math.min(0.68 * hw, 1.5 * hh) : 1.5 * hw;
    W.scale = worldW / W.inkW;
    W.base.set(wide ? 0.53 * hw : 0, -0.3 * hh, Z);
    W.hidden = false;
    if (!wide) {
      const vh = window.innerHeight;
      const kicker = document.querySelector('.hero-kicker'), nav = document.querySelector('.nav');
      const top = kicker ? kicker.getBoundingClientRect().top + window.scrollY : 0;
      const navB = nav ? nav.getBoundingClientRect().bottom : 64;
      const wordH = ((W.inkH * W.scale) / (2 * hh)) * vh;
      if (top - navB < wordH * 1.8) W.hidden = true;
      else W.base.y = (1 - (navB + top) / vh) * hh;
    }
    /* turn partly toward the camera */
    W.restYaw = -0.5 * Math.atan2(W.base.x, CAM_Z - Z);
    W.restPitch = 0.5 * Math.atan2(W.base.y, CAM_Z - Z);
    const devH = (canvas.clientHeight || window.innerHeight) * renderer.getPixelRatio();
    W.u.uPx.value = (2 * hh / devH) / W.scale;
    /* bend the background by up to about a third of the letter height */
    const hUV = (W.inkH * W.scale) / (2 * hh);
    W.u.uRefr.value.set(0.34 * hUV / camera.aspect, 0.34 * hUV);
  }

  function setResolution(w, h) {
    res = [w, h];
    if (W.u) W.u.uRes.value.set(w, h);
  }

  /* ---------- picking ---------- */
  function pointerLocal(x, y, out) {
    ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    local.copy(ray.ray).applyMatrix4(inv);
    if (Math.abs(local.direction.z) < 1e-4) return false;
    const t = -local.origin.z / local.direction.z;
    if (t < 0) return false;
    out.copy(local.direction).multiplyScalar(t).add(local.origin);
    return true;
  }
  const fieldAt = (x, y) => sampleSDF(W.field, x + W.field.width / 2, W.field.height / 2 - y);
  const letterAt = (x) => W.gaps.filter((g) => x > g).length;

  /* ---------- grab, tap, drag ---------- */
  function onDown(e) {
    if (!W.ready || W.hidden || W.fade < 0.5 || S.shot !== 'hero' || !overScene(e.clientY)) return;
    if (e.target instanceof Element && e.target.closest('a, button, input, textarea, select, dialog, .dock, .nav, .pop, .lg')) return;
    if (!pointerLocal(e.clientX, e.clientY, cur) || fieldAt(cur.x, cur.y) > NEAR_OUT) return;
    if (!reduced()) {
      const L = W.L[letterAt(cur.x)];
      L.vy += 330;
      L.va += (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 2);
      W.wob.set(cur.x, S.time, 1, 0);
    }
    if (e.pointerType !== 'touch' && e.button === 0) {
      e.preventDefault();
      W.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dy: W.dy, dp: W.dp };
      root.classList.add('gl-dragging');
    }
    kick();
  }
  function onMove(e) {
    if (!W.drag || e.pointerId !== W.drag.id) return;
    W.dy = clamp(W.drag.dy + (e.clientX - W.drag.x) * 0.007, -0.9, 0.9);
    W.dp = clamp(W.drag.dp + (e.clientY - W.drag.y) * 0.006, -0.6, 0.6);
    kick();
  }
  function onUp(e) {
    if (!W.drag || (e && e.pointerId !== undefined && e.pointerId !== W.drag.id)) return;
    W.drag = null;
    root.classList.remove('gl-dragging');
    kick();
  }
  window.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp, { passive: true });
  window.addEventListener('pointercancel', onUp, { passive: true });
  window.addEventListener('blur', () => onUp());

  function setOver(over) {
    if (over === W.over) return;
    W.over = over;
    root.classList.toggle('gl-grab', over);
    document.dispatchEvent(new CustomEvent('scene-hover', { detail: { over } }));
  }

  /* ---------- per frame ---------- */
  function update(dt, still) {
    if (!W.ready) return false;
    const show = S.shot === 'hero' && !W.hidden;
    W.fade = still ? (show ? 1 : 0) : W.fade + ((show ? 1 : 0) - W.fade) * (1 - Math.exp(-dt * (show ? 1.6 : 6)));
    W.mesh.visible = W.fade > 0.003;
    if (!W.mesh.visible) { setOver(false); return false; }
    W.u.uAlpha.value = smooth(Math.min(1, W.fade));

    /* where is the cursor on the glass? */
    const active = !!W.drag || (S.ptr.active && overScene(S.ptr.y));
    let near = 1e9, hover = -1;
    if (active && pointerLocal(S.ptr.x, S.ptr.y, cur)) {
      near = fieldAt(cur.x, cur.y);
      if (near < (W.over ? NEAR_OUT : NEAR_IN)) hover = letterAt(cur.x);
      W.bulge.x = cur.x; W.bulge.y = cur.y;
    }
    if (W.drag) hover = W.hover >= 0 ? W.hover : hover;
    W.hover = hover;
    setOver(hover >= 0 || !!W.drag);
    const bulgeTo = active ? 9 * clamp(1 - near / 90, 0, 1) : 0;

    const t = S.time;
    const k = (rate) => (still ? 1 : 1 - Math.exp(-dt * rate));
    if (still) { W.bulge.z = bulgeTo; W.bulgeV = 0; } else { [W.bulge.z, W.bulgeV] = spring(W.bulge.z, W.bulgeV, bulgeTo, 90, 14, dt); }

    W.L.forEach((L, i) => {
      const lifted = i === hover;
      const toY = still ? 0 : Math.sin(t * 1.05 + i * 0.9) * 3;
      const toZ = lifted ? 18 : 0, toS = lifted ? 5 : 0;
      if (still) {
        L.y = toY; L.z = toZ; L.s = toS; L.a = 0; L.vy = L.vz = L.vs = L.va = 0;
      } else {
        [L.y, L.vy] = spring(L.y, L.vy, toY, 120, 7, dt);
        [L.z, L.vz] = spring(L.z, L.vz, toZ, 160, 13, dt);
        [L.s, L.vs] = spring(L.s, L.vs, toS, 200, 14, dt);
        [L.a, L.va] = spring(L.a, L.va, 0, 120, 6, dt);
      }
      W.u.uLet.value[i].set(clamp(L.y, -LIFT_MAX, LIFT_MAX), clamp(L.z, -LIFT_MAX, LIFT_MAX), clamp(L.s, -4, 10), clamp(L.a, -0.6, 0.6));
    });
    if (W.wob.z > 0 && t - W.wob.y > 3) W.wob.z = 0;

    /* turn: toward the cursor, by hand, and slowly on its own */
    const lx = active ? S.ptr.nx : 0, ly = active ? S.ptr.ny : 0;
    W.look.x += (lx - W.look.x) * k(3);
    W.look.y += (ly - W.look.y) * k(3);
    if (W.drag) {
      W.vdy += ((W.dy - W.pdy) / Math.max(dt, 1e-3) - W.vdy) * 0.5;
      W.vdp += ((W.dp - W.pdp) / Math.max(dt, 1e-3) - W.vdp) * 0.5;
    } else if (still) {
      W.dy = W.dp = W.vdy = W.vdp = 0;
    } else {
      [W.dy, W.vdy] = spring(W.dy, W.vdy, 0, 38, 4.2, dt);
      [W.dp, W.vdp] = spring(W.dp, W.vdp, 0, 38, 4.2, dt);
    }
    W.pdy = W.dy; W.pdp = W.dp;
    const idle = still ? 0 : 1;
    const yaw = W.restYaw + idle * Math.sin(t * 0.23) * 0.08 + W.look.x * 0.16 + W.dy;
    const pitch = W.restPitch + idle * Math.sin(t * 0.19 + 1) * 0.05 - W.look.y * 0.1 + W.dp;
    const roll = idle * Math.sin(t * 0.15) * 0.02;

    W.mesh.position.copy(W.base);
    W.mesh.position.y += idle * Math.sin(t * 0.5) * 0.04;
    W.mesh.rotation.set(pitch, yaw, roll);
    W.mesh.scale.setScalar(W.scale);
    W.mesh.updateMatrixWorld(true);
    inv.copy(W.mesh.matrixWorld).invert();
    W.u.uCam.value.copy(camera.position).applyMatrix4(inv);
    W.u.uRot.value.setFromMatrix4(rotM.extractRotation(W.mesh.matrixWorld));

    /* still settling? */
    const moving = W.L.some((L) => Math.abs(L.vy) + Math.abs(L.vz) + Math.abs(L.vs) + Math.abs(L.va) > 0.05)
      || Math.abs(W.vdy) + Math.abs(W.vdp) > 0.002 || Math.abs(W.bulgeV) > 0.05 || W.fade < 0.995 && show;
    return moving;
  }

  build();

  return {
    scene, layout, setResolution, update,
    get visible() { return W.ready && W.mesh.visible; },
    debug: () => ({ ready: W.ready, hidden: W.hidden, fade: +W.fade.toFixed(2), hover: W.hover, over: W.over, drag: !!W.drag, scale: +W.scale.toFixed(5), field: W.field && [W.field.width, W.field.height], shape: W.u && W.u.uShape.value.toArray().map((v) => +v.toFixed(1)) }),
    W
  };
}
