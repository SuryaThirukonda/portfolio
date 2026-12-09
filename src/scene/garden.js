import { VERT, FRAG } from './garden.glsl.js';
import { nameMark } from '../ascii.js';

/* ---------------------------------------------------------------------------
   The garden: a moonlit pond drawn like a woodblock print, live. One fixed
   canvas sits behind the page and a single fragment shader paints it in flat
   layers with thin keylines: sky and cloud bands, the moon, three lines of
   trees, a pagoda with lit screens between cloud-pruned pines, an arched
   bridge, and water that mirrors all of it. This file owns what moves: the
   camera, the lily pads (a little spring physics), the lotus that opens near
   the cursor, the fireflies that gather to it, the rings a click sends across
   the water, and the koi. It also mirrors the hero's name in the pond: the
   name is drawn by the page (src/ascii.js), and the water under it reflects
   that canvas. The page scrolls through one continuous shot: the hero has the
   land along the top and the name standing on the water, then the view tips
   down and the work and the projects drift over the near water with the koi
   under them, and at the end it lifts again to the pagoda and the moon. No
   libraries; plain WebGL 2.
   --------------------------------------------------------------------------- */

const H = 0.34, FX = 1.21, SQ = 0.36;
const N_PAD = 12, N_FLY = 12, N_RIP = 8, N_KOI = 6;
const POND = 0.46;             /* how far below the waterline the near water (seen from above) starts */
const DRIFT = 0.34;            /* how fast the near water passes, against the page */

/* Palette order matches the shader's PAL() list. */
const NIGHT = ['#0a3940', '#15605f', '#f0b088', '#fdf3c0', '#ffe9a6', '#2f837a', '#1c6562', '#0f4a4c', '#0a3338', '#072328', '#a9e0cb', '#f3b23c', '#ffe08a', '#e9694f', '#3f8f7b', '#79bd9f', '#0b4147', '#f7a9a0'];
const DAWN = ['#cfe0d2', '#f1ead6', '#f8c9a4', '#ee6a4a', '#f9b891', '#b6d1c1', '#8ab6a5', '#5a9387', '#2f6f6a', '#1c5252', '#154245', '#e39a34', '#ffd98a', '#d9532f', '#6aa98a', '#a9d4b2', '#9bc6ba', '#f6b3a8'];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const PAL_N = NIGHT.map(rgb), PAL_D = DAWN.map(rgb);

/* Lily pads: x, depth below the waterline, base radius, flower size (0 for none), tone. */
const PADS = [
  [0.06, 0.300, 0.100, 0, 0.2], [0.42, 0.275, 0.095, 0.80, 0.5], [0.24, 0.180, 0.070, 0, 0.8],
  [0.70, 0.205, 0.075, 0, 0.3], [0.92, 0.265, 0.085, 0, 0.6], [1.04, 0.150, 0.060, 0, 0.9],
  [1.20, 0.305, 0.100, 0.85, 0.4], [1.33, 0.170, 0.066, 0.80, 0.7], [1.48, 0.250, 0.090, 0, 0.2],
  [1.58, 0.140, 0.058, 0, 0.8], [1.68, 0.315, 0.100, 0, 0.5], [1.88, 0.220, 0.080, 0.80, 0.3]
];

/* Koi: length, then a number that picks the pattern (see drawKoi in the shader). */
const KOI = [[0.150, 0.03], [0.120, 0.075], [0.165, 0.10], [0.110, 0.12], [0.140, 0.045], [0.125, 0.092]];

const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function program(gl) {
  const make = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader failed to compile');
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, make(gl.VERTEX_SHADER, VERT));
  gl.attachShader(p, make(gl.FRAGMENT_SHADER, FRAG));
  gl.bindAttribLocation(p, 0, 'aPos');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'program failed to link');
  return p;
}

export function startScene(canvas) {
  const root = document.documentElement;
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isDark = () => root.dataset.theme === 'dark';
  const panel = document.getElementById('panel');
  const hero = document.getElementById('top');
  const closing = document.getElementById('contact');
  const sheet = document.getElementById('detail');

  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL 2 is not available');
  const prog = program(gl);
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  ['uRes', 'uDpr', 'uTime', 'uLight', 'uView', 'uCam', 'uMoon', 'uPtr', 'uRip', 'uPad', 'uPadB', 'uFly', 'uPal', 'uPond', 'uKoi', 'uKoiB', 'uName', 'uNameTex']
    .forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });

  /* The name's canvas as a texture, refreshed whenever the page redraws it. */
  const nameTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, nameTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(U.uNameTex, 0);
  let nameSeen = -1, padsSetBy = -1;

  const small = () => Math.min(window.innerWidth, window.innerHeight) < 700;
  let dpr = Math.min(window.devicePixelRatio || 1, small() ? 1.5 : 1.75);
  let W = 1, Hh = 1;

  const S = {
    time: 20, light: isDark() ? 0 : 1, shot: 'hero', shotK: 0, visible: true,
    scroll: -1, close: 0, tilt: 0, tiltK: 0, pond: 0, win: [0, 2, 0, 1],
    ptr: { x: 0, y: 0, nx: 0, active: false, last: 0 }, parX: 0, hold: 0,
    px: 0, py: 0, pvx: 0, pvy: 0, pAmt: 0,
    view: [1, H, 1, 1], cam: [0, 0], moon: [1.1, 0.68, 0.088, 1],
    hero: [0.44, 0.9], name: [0, 0, 0, 0],
    wakeX: 0, wakeY: 0, wakeT: 0, rip: 0
  };

  const pads = PADS.map(([x, dep, r0, flower, tone], i) => ({
    hx: x, hy: H - dep, x, y: H - dep, vx: 0, vy: 0, r0, flower, tone,
    rot: 0.6 + i * 2.1, vr: 0, bloom: 0.2, vb: 0, seed: i * 1.7
  }));
  const flies = Array.from({ length: N_FLY }, (_, i) => ({
    x: 0.3 + 1.5 * ((i * 0.618) % 1), y: H - 0.12 + 0.42 * ((i * 0.381 + 0.2) % 1), vx: 0, vy: 0, seed: i * 3.3 + 1, b: 0
  }));
  const koi = KOI.map(([len, pat], i) => ({
    x: 0.25 + 1.9 * ((i * 0.618 + 0.13) % 1), y: H - POND - 0.12 - 0.85 * ((i * 0.381 + 0.3) % 1),
    th: i * 2.4, sp: 0.05, ph: i * 1.3, turn: 0, rush: 0, len, pat, seed: i * 5.1 + 2
  }));
  /* Rings: where and when each began, and how far the near water had travelled by then. */
  const rips = new Float32Array(N_RIP * 4), ripAt = new Float32Array(N_RIP * 2), ripU = new Float32Array(N_RIP * 4);
  for (let i = 0; i < N_RIP; i++) rips[i * 4 + 2] = -99;
  const koiU = new Float32Array(N_KOI * 4), koiB = new Float32Array(N_KOI * 4);
  const padU = new Float32Array(N_PAD * 4), padB = new Float32Array(N_PAD * 4);
  const flyU = new Float32Array(N_FLY * 3), palU = new Float32Array(18 * 3);

  /* ---------- framing ---------- */
  /* The hero's framing follows the page: the waterline goes a little above the name, and
     the land is scaled to fit between it and the top of the window (the tip of the pagoda
     may tuck under the menu bar). Measured from the layout, not from where things are on
     screen, so scrolling and the reveal transforms do not move it. */
  function measureHero() {
    const el = nameMark.canvas;
    if (!el || !el.offsetHeight) return;
    let top = 0;
    for (let n = el; n && n !== document.body; n = n.offsetParent) top += n.offsetTop;
    const a = W / Hh;
    const gap = clamp(Hh * 0.062, 36, 60);
    const wl = clamp(top - gap, Hh * 0.2, Hh * 0.6);
    S.hero[0] = wl / Hh;
    S.hero[1] = clamp(Math.min((wl - 26) / (0.435 * Hh), a / 0.92), 0.42, 0.95);
    needsFrame = true;
  }
  function frameView(still) {
    const a = W / Hh;
    const n = sstep(1.35, 0.85, a);       /* 0 on wide screens, 1 on tall ones */
    const c = S.shotK;                    /* 0 the hero's framing, 1 the closing scene's */
    S.view[0] = lerp(lerp(0.77, 0.5, n), lerp(0.66, 0.5, n), c) * a;
    S.view[1] = lerp(1 - S.hero[0], lerp(0.44, 0.72, n), c);
    S.view[2] = lerp(S.hero[1], lerp(1.12, 0.55, n), c);
    S.view[3] = a;
    const sc = S.view[2];
    /* Scrolling tips the view down. At first the print moves with the page; it eases off as
       the land and its reflection leave the top of the frame, and from there only the near
       water passes, slowly. Coming up to the closing scene the view lifts again. */
    const tMax = (1 - S.view[1]) / sc + POND + 0.04;
    const sd = S.scroll / sc, sEnd = 1.6 / sc;
    const down = tMax * (1 - Math.pow(1 - clamp(sd / sEnd, 0, 1), sEnd / tMax));
    const tilt = still ? 0 : down * (1 - sstep(0, 1, S.close));
    S.tilt = tilt; S.tiltK = tilt / tMax;
    S.cam[1] = -tilt;
    S.pond = still ? 0 : DRIFT * (sd - tilt);
    /* The moon lags the land a little as the view tips. */
    S.moon[0] = lerp(lerp(1.10, 1.10, n), lerp(1.06, 1.13, n), c);
    S.moon[1] = H + lerp(lerp(0.33, 0.24, n), lerp(0.20, 0.17, n), c) - tilt * 0.10;
    S.moon[2] = lerp(lerp(0.088, 0.075, n), lerp(0.12, 0.10, n), c);
    /* The frame in design space: left, right, bottom, top. */
    S.win[0] = FX - S.view[0] / sc; S.win[1] = FX + (a - S.view[0]) / sc;
    S.win[2] = H - S.view[1] / sc - tilt; S.win[3] = H + (1 - S.view[1]) / sc - tilt;
  }
  /* A point on the page (client px) in design space. */
  function toDesign(x, y, out) {
    const sx = x / Hh, sy = 1 - y / Hh;
    out[0] = FX + (sx - S.view[0]) / S.view[2];
    out[1] = H + (sy - S.view[1]) / S.view[2] + S.cam[1];
    return out;
  }

  function resize() {
    W = canvas.clientWidth || window.innerWidth;
    Hh = canvas.clientHeight || window.innerHeight;
    const w = Math.max(1, Math.round(W * dpr)), h = Math.max(1, Math.round(Hh * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    needsFrame = true;
    measureHero();
  }
  /* Where the name is on screen, in design space (left, foot, width, height), and a fresh
     copy of its canvas for the water to mirror. */
  function readName() {
    const el = nameMark.canvas;
    S.name[2] = 0;
    if (!el || !el.width) return;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.bottom < -Hh || r.top > Hh * 1.5) return;
    toDesign(r.left, r.bottom, tmp);
    const k = Hh * S.view[2];
    S.name[0] = tmp[0]; S.name[1] = tmp[1]; S.name[2] = r.width / k; S.name[3] = r.height / k;
    if (nameSeen !== nameMark.version) {
      nameSeen = nameMark.version;
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    }
  }

  /* ---------- interaction ---------- */
  /* The whole page is the scene now; it only rests while a project sheet covers it. */
  const sceneOpen = () => !(sheet && sheet.open);
  /* 0 on the far water, 1 on the near water that the page scrolls across. */
  const nearWater = (y) => sstep(0.30, POND + 0.10, H - y);
  const squash = (y) => clamp(0.30 + 0.55 * (H - y), SQ, 1);
  const tmp = [0, 0];
  function ripple(x, y, strength) {
    const i = S.rip++ % N_RIP, o = i * 4;
    rips[o] = x; rips[o + 1] = y; rips[o + 2] = S.time; rips[o + 3] = strength;
    ripAt[i * 2] = S.pond; ripAt[i * 2 + 1] = nearWater(y);
  }
  window.addEventListener('pointermove', (e) => {
    S.ptr.x = e.clientX; S.ptr.y = e.clientY;
    S.ptr.nx = (e.clientX / window.innerWidth) * 2 - 1;
    S.ptr.active = e.pointerType === 'mouse' ? sceneOpen() : S.ptr.active;
    S.ptr.last = performance.now();
  }, { passive: true });
  root.addEventListener('pointerleave', () => { S.ptr.active = false; });
  window.addEventListener('pointerdown', (e) => {
    if (reduced() || !sceneOpen()) return;
    if (e.target instanceof Element && e.target.closest('a, button, input, dialog, .nav, .pop, .lg, .card, .tl')) return;
    S.ptr.x = e.clientX; S.ptr.y = e.clientY;
    if (e.pointerType !== 'mouse') { S.ptr.active = true; S.hold = performance.now() + 2600; }
    toDesign(e.clientX, e.clientY, tmp);
    if (tmp[1] < H) {
      /* On the water: rings, and a shove for the pads near by. */
      ripple(tmp[0], tmp[1], 1);
      /* koi bolt from the splash */
      const wx = tmp[0] - S.cam[0] * 0.55, wy = tmp[1] - S.pond;
      koi.forEach((k) => {
        const dx = k.x - wx, dy = k.y - wy;
        const d = Math.hypot(dx, dy) || 1e-3;
        if (d > 0.45) return;
        k.th = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.8;
        k.rush = 1 - d / 0.6;
      });
      pads.forEach((p) => {
        const dx = p.x - tmp[0], dy = (p.y - tmp[1]) / SQ;
        const d = Math.hypot(dx, dy) || 1e-3;
        const f = Math.exp(-d * d / 0.05) * 0.16;
        p.vx += (dx / d) * f; p.vy += (dy / d) * f * SQ; p.vr += (Math.random() - 0.5) * f * 9;
      });
    } else {
      /* In the air: the fireflies scatter from the spot. */
      flies.forEach((f) => {
        const dx = f.x - tmp[0], dy = f.y - tmp[1];
        const d = Math.hypot(dx, dy) || 1e-3;
        const k = Math.exp(-d * d / 0.08) * 0.5;
        f.vx += (dx / d) * k; f.vy += (dy / d) * k; f.b = 1.6;
      });
    }
    needsFrame = true;
  }, { passive: true });
  document.addEventListener('theme-change', () => { needsFrame = true; });

  /* ---------- simulation ---------- */
  /* Where a pad rests: its home, with a slow drift around it. Pads keep clear of the name
     and of its reflection, so a home that falls inside that patch of water moves out by its
     nearest edge. Those sent up toward the far shore are small by the time they arrive, and
     stop at slightly different distances so they don't line up. */
  const home = [0, 0];
  function padHome(p) {
    const dep = H - p.y;
    let hx = p.hx + Math.sin(S.time * 0.11 + p.seed) * 0.012;
    let hy = p.hy + Math.cos(S.time * 0.09 + p.seed * 1.3) * 0.004;
    if (S.name[2] > 0) {
      const par = S.cam[0] * (0.20 + dep * 1.3);
      const pr = p.r0 * (0.35 + 2.2 * dep);
      const foot = Math.min(S.name[1], H), top = foot + S.name[3];
      const rx = S.name[2] / 2 + pr + 0.02, ry = S.name[3] * 0.98 + pr * 0.5 + 0.02;
      const cx = S.name[0] + S.name[2] / 2 + par, cy = foot + S.name[3] * 0.03;
      const ox = rx - Math.abs(hx - cx), oy = ry - Math.abs(hy - cy);
      if (ox > 0 && oy > 0) {
        if (ox < oy) hx = cx + (hx < cx ? -rx : rx);
        else if (hy < cy) hy = cy - ry;
        else hy = Math.min(H - 0.03, top + 0.026 + 0.022 * Math.abs(Math.sin(p.seed * 12.9898)));
      }
    }
    home[0] = hx; home[1] = hy;
  }
  /* Put every pad where it rests, with no travel. */
  function placePads() {
    pads.forEach((p) => {
      for (let i = 0; i < 3; i++) { padHome(p); p.x = home[0]; p.y = Math.min(H - 0.03, home[1]); }
      p.vx = 0; p.vy = 0;
    });
  }

  function simulate(dt, active) {
    /* pointer in design space, with its velocity */
    toDesign(S.ptr.x, S.ptr.y, tmp);
    if (active) {
      S.pvx = lerp(S.pvx, clamp((tmp[0] - S.px) / dt, -2, 2), 0.2);
      S.pvy = lerp(S.pvy, clamp((tmp[1] - S.py) / dt, -2, 2), 0.2);
    } else { S.pvx *= 0.9; S.pvy *= 0.9; }
    S.px = tmp[0]; S.py = tmp[1];
    S.pAmt += ((active ? 1 : 0) - S.pAmt) * (1 - Math.exp(-dt * 4));

    /* a wake: small rings left along the cursor's path over the water */
    if (active && S.py < H - 0.004) {
      const moved = Math.hypot(S.px - S.wakeX, (S.py - S.wakeY) / squash(S.py));
      if (moved > 0.07 && S.time - S.wakeT > 0.16) {
        ripple(S.px, S.py, 0.42);
        S.wakeX = S.px; S.wakeY = S.py; S.wakeT = S.time;
      }
    }

    pads.forEach((p) => {
      const dep = H - p.y;
      const par = S.cam[0] * (0.20 + dep * 1.3);
      padHome(p);
      const hx = home[0], hy = home[1];
      let ax = (hx - p.x) * 2.2 - p.vx * 1.7;
      let ay = (hy - p.y) * 2.2 - p.vy * 1.7;
      const dx = (p.x - par) - S.px, dy = (p.y - S.py) / SQ;
      const d = Math.hypot(dx, dy) || 1e-3;
      if (active) {
        /* the cursor nudges pads aside and drags them along a little */
        const reach = 0.17;
        if (d < reach) {
          const f = Math.pow(1 - d / reach, 2) * 1.5;
          ax += (dx / d) * f + S.pvx * f * 0.22;
          ay += ((dy / d) * f + S.pvy * f * 0.22) * SQ;
          p.vr += (dx * S.pvy - dy * S.pvx) * f * dt * 6;
        }
      }
      p.vx += ax * dt; p.vy += ay * dt;
      p.x += p.vx * dt; p.y = Math.min(H - 0.03, p.y + p.vy * dt);
      p.vr -= p.vr * 1.2 * dt;
      p.rot += (p.vr + 0.02 * Math.sin(S.time * 0.2 + p.seed)) * dt;
      /* lotus open toward the cursor */
      const want = active ? 0.22 + 0.78 * Math.exp(-d * d / 0.03) : 0.22 + 0.10 * Math.sin(S.time * 0.4 + p.seed);
      p.vb += ((want - p.bloom) * 26 - p.vb * 7) * dt;
      p.bloom = clamp(p.bloom + p.vb * dt, 0, 1.15);
    });

    flies.forEach((f) => {
      const t = S.time;
      /* wander on two slow sines each, inside a band above and below the waterline */
      let ax = Math.sin(t * 0.31 + f.seed) * 0.05 + Math.sin(t * 0.83 + f.seed * 2.1) * 0.03;
      let ay = Math.cos(t * 0.27 + f.seed * 1.7) * 0.04 + Math.sin(t * 0.71 + f.seed) * 0.02;
      const cx = FX + (0.5 * S.view[3] - S.view[0]) / S.view[2];
      ax += (cx + Math.sin(f.seed * 9.1) * 0.75 * S.view[3] / S.view[2] * 0.5 - f.x) * 0.06;
      /* over the far water they keep near the waterline; once the view has tipped down
         they spread through the frame and keep up with it */
      const midY = (S.win[2] + S.win[3]) / 2, spanY = S.win[3] - S.win[2];
      const homeY = lerp(H + 0.06 + Math.sin(f.seed * 4.3) * 0.16, midY + Math.sin(f.seed * 4.3) * 0.36 * spanY, S.tiltK);
      ay += (homeY - f.y) * lerp(0.10, 0.9, S.tiltK);
      if (active) {
        /* drawn to the cursor, and round it */
        const dx = S.px - f.x, dy = S.py - f.y;
        const d = Math.hypot(dx, dy) || 1e-3;
        const pull = Math.exp(-d * d / 0.35) * 0.55;
        ax += (dx / d) * pull * Math.min(1, d * 9) - (dy / d) * pull * 0.5;
        ay += (dy / d) * pull * Math.min(1, d * 9) + (dx / d) * pull * 0.5;
      }
      f.vx += (ax - f.vx * 1.4) * dt; f.vy += (ay - f.vy * 1.4) * dt;
      f.x += f.vx * dt; f.y += f.vy * dt;
      f.b += ((0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * (0.9 + (f.seed % 1) * 0.8) + f.seed * 5), 3)) - f.b) * Math.min(1, dt * 3);
    });

    /* Koi wander the near water. They are curious about the cursor but keep their distance,
       turn back from the edges of the frame, and when the page scrolls past them they come
       round again from the side the frame is moving toward. */
    const t = S.time;
    const xl = S.win[0], xr = S.win[1];
    const top = Math.min(S.win[3], H - POND) - S.pond, bot = Math.min(S.win[2], H - POND - 0.6) - S.pond;
    const cwx = S.px - S.cam[0] * 0.55, cwy = S.py - S.pond;
    koi.forEach((k) => {
      let turn = 0.55 * Math.sin(t * 0.23 + k.seed) + 0.35 * Math.sin(t * 0.61 + k.seed * 2.3);
      let gx = 0, gy = 0;
      if (k.x < xl + 0.10) gx += (xl + 0.10 - k.x) * 8; else if (k.x > xr - 0.10) gx -= (k.x - (xr - 0.10)) * 8;
      if (k.y > top - 0.10) gy -= (k.y - (top - 0.10)) * 8; else if (k.y < bot + 0.08) gy += (bot + 0.08 - k.y) * 8;
      if (active) {
        const dx = cwx - k.x, dy = cwy - k.y;
        const d = Math.hypot(dx, dy) || 1e-3;
        if (d < 0.11) { gx -= (dx / d) * 2.4; gy -= (dy / d) * 2.4; }
        else if (d < 0.6) { const pull = 0.5 * (1 - d / 0.6); gx += (dx / d) * pull - (dy / d) * pull * 0.6; gy += (dy / d) * pull + (dx / d) * pull * 0.6; }
      }
      const g = Math.hypot(gx, gy);
      if (g > 1e-3) {
        let da = Math.atan2(gy, gx) - k.th;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        turn += da * Math.min(2.5, g * 2.2);
      }
      turn = clamp(turn, -2.4, 2.4);
      k.th += turn * dt;
      k.turn += (turn * 0.11 - k.turn) * Math.min(1, dt * 4);
      k.rush *= Math.exp(-dt * 1.6);
      k.sp += ((0.042 + 0.016 * Math.sin(t * 0.17 + k.seed) + k.rush * 0.30) - k.sp) * Math.min(1, dt * 3);
      k.x += Math.cos(k.th) * k.sp * dt; k.y += Math.sin(k.th) * k.sp * dt;
      k.ph += (3.2 + k.sp * 95) * dt;
      /* left behind by the frame: come back in from just outside it */
      if (k.y > top + 0.40) { k.y = bot - 0.14; k.x = lerp(xl, xr, Math.random()); k.th = Math.PI / 2 + (Math.random() - 0.5); }
      else if (k.y < bot - 0.40) { k.y = top + 0.10; k.x = lerp(xl, xr, Math.random()); k.th = -Math.PI / 2 + (Math.random() - 0.5); }
      if (k.x < xl - 0.35) { k.x = xr + 0.14; k.th = Math.PI + (Math.random() - 0.5); }
      else if (k.x > xr + 0.35) { k.x = xl - 0.14; k.th = (Math.random() - 0.5); }
    });
  }

  function upload() {
    /* far pads first, so near ones overlap them */
    const order = pads.slice().sort((a, b) => b.y - a.y);
    order.forEach((p, i) => {
      const dep = H - p.y;
      padU.set([p.x, p.y + Math.sin(S.time * 0.9 + p.seed) * 0.0012, p.r0 * (0.35 + 2.2 * dep), p.rot], i * 4);
      padB.set([p.flower, p.bloom, p.tone, 1], i * 4);
    });
    flies.forEach((f, i) => flyU.set([f.x, f.y, f.b], i * 3));
    koi.forEach((k, i) => {
      koiU.set([k.x, k.y, k.th, k.ph], i * 4);
      koiB.set([k.len, k.pat, k.turn, 1], i * 4);
    });
    /* rings on the near water ride along with it as the page scrolls */
    for (let i = 0; i < N_RIP; i++) {
      const o = i * 4;
      ripU[o] = rips[o]; ripU[o + 1] = rips[o + 1] + (S.pond - ripAt[i * 2]) * ripAt[i * 2 + 1];
      ripU[o + 2] = rips[o + 2]; ripU[o + 3] = rips[o + 3];
    }
    for (let i = 0; i < 18; i++) for (let j = 0; j < 3; j++) palU[i * 3 + j] = lerp(PAL_N[i][j], PAL_D[i][j], S.light);
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uDpr, canvas.height / Hh);
    gl.uniform1f(U.uTime, S.time);
    gl.uniform1f(U.uLight, S.light);
    gl.uniform4fv(U.uView, S.view);
    gl.uniform2fv(U.uCam, S.cam);
    gl.uniform4fv(U.uMoon, S.moon);
    gl.uniform3f(U.uPtr, S.px, S.py, S.pAmt);
    gl.uniform4fv(U.uRip, ripU);
    gl.uniform1f(U.uPond, S.pond);
    gl.uniform4fv(U.uName, S.name);
    gl.uniform4fv(U.uKoi, koiU);
    gl.uniform4fv(U.uKoiB, koiB);
    gl.uniform4fv(U.uPad, padU);
    gl.uniform4fv(U.uPadB, padB);
    gl.uniform3fv(U.uFly, flyU);
    gl.uniform3fv(U.uPal, palU);
  }

  /* ---------- loop ---------- */
  const smooth = (x) => x * x * (3 - 2 * x);
  let needsFrame = true;
  let last = performance.now();
  let frames = 0, slowFrames = 0, started = false;
  const probe = new Uint8Array(4);

  function frame(now) {
    const real = Math.min(0.25, (now - last) / 1000);
    last = now;
    const dt = Math.min(0.05, real);

    /* A page opened straight onto a project sheet still gets its first frame, so the sheet
       has the print behind it; after that the scene rests while a sheet is open. */
    S.visible = !document.hidden && (sceneOpen() || !started);

    const target = isDark() ? 0 : 1;
    const lightMoving = Math.abs(target - S.light) > 0.001;
    if (lightMoving) {
      S.light += (target - S.light) * (1 - Math.exp(-real * 5));
      if (Math.abs(target - S.light) < 0.002) S.light = target;
    }
    if (!S.visible) return;
    const still = reduced();
    if (still && !needsFrame && !lightMoving) return;
    needsFrame = false;
    if (!still) S.time += dt;

    /* Where the page is: screens scrolled, how far through the sheet of work, and how near
       the closing scene is. The view follows the scroll a breath behind, so a wheel's
       steps arrive as one movement. */
    const vh = window.innerHeight;
    const pr = panel.getBoundingClientRect();
    const lead = 0.8 * vh;
    const scroll = Math.max(0, -hero.getBoundingClientRect().top / vh);
    const close = clamp((vh + lead - pr.bottom) / (lead + Math.min(closing ? closing.offsetHeight : vh, vh)), 0, 1);
    const ease = S.scroll < 0 || still ? 1 : 1 - Math.exp(-real * 16);
    S.scroll = S.scroll < 0 ? scroll : S.scroll + (scroll - S.scroll) * ease;
    S.close += (close - S.close) * ease;
    /* held still, the view keeps to the two framings: the hero's, and the closing scene's */
    S.shotK = still ? (close > 0.5 ? 1 : 0) : smooth(clamp(-pr.top / Math.max(1, pr.height - vh - lead), 0, 1));
    S.shot = S.close > 0.5 ? 'close' : S.tiltK > 0.6 ? 'pond' : 'hero';
    frameView(still);
    readName();
    /* Pads start out where they rest rather than sliding off the name as the page opens;
       held still (reduced motion) they are simply placed there. */
    if (S.name[2] > 0) {
      if (padsSetBy < 0) padsSetBy = now + 900;
      if (still || now < padsSetBy) placePads();
    }
    /* The view leans toward the cursor, and drifts a little on its own. */
    S.parX += ((still ? 0 : S.ptr.nx * 0.05) - S.parX) * (1 - Math.exp(-dt * 2.5));
    S.cam[0] = S.parX + (still ? 0 : Math.sin(S.time * 0.05) * 0.014);

    const active = !still && (S.ptr.active || now < S.hold);
    if (!still) simulate(Math.max(dt, 1e-3), active);
    upload();
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (!started) { started = true; root.classList.add('gl-on'); }

    /* Keep the frame rate: step the resolution down if frames run long. Long gaps between
       frames can also mean the tab is being throttled, so before giving up resolution, time
       one draw for real (a one-pixel read waits for the GPU to finish it). */
    if (!still) {
      frames++;
      if (real > 0.028) slowFrames++;
      if (frames >= 90) {
        if (slowFrames > 45 && dpr > 0.8) {
          const t0 = performance.now();
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, probe);
          if (performance.now() - t0 > 14) { dpr = Math.max(0.75, dpr - 0.25); resize(); }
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
  /* the hero's copy can change height on its own (fonts arriving, text wrapping) */
  const heroCopy = document.getElementById('heroContent');
  if (heroCopy && 'ResizeObserver' in window) new ResizeObserver(measureHero).observe(heroCopy);
  window.addEventListener('scroll', () => { needsFrame = true; }, { passive: true });
  raf = requestAnimationFrame(loop);

  return {
    stop() { cancelAnimationFrame(raf); },
    debug: () => ({ dpr, shot: S.shot, light: S.light, visible: S.visible, time: +S.time.toFixed(1), tilt: +S.tilt.toFixed(3), pond: +S.pond.toFixed(3), view: S.view.map((v) => +v.toFixed(3)) }),
    /* live handles, dev server only */
    ...(import.meta.env.DEV ? { dev: { S, pads, flies, koi, rips, ripple, toDesign, frame, kick: () => { needsFrame = true; } } } : {})
  };
}
