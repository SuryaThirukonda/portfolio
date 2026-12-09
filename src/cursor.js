/* The glass cursor.
   On devices with a mouse or trackpad, a small bead of liquid glass replaces the pointer
   across the whole page. It lenses whatever is under it: on Chromium an SVG displacement
   map magnifies the middle and bends the rim hard, with red, green and blue bent by
   slightly different amounts; other engines get frosted glass with the same rim and
   highlights. It sits exactly on the pointer: its position is written in the same event
   that reports the move, with no easing in between, so the only latency left is the
   browser's own frame. Only its shape is sprung: it stretches a little along its velocity,
   swells over anything clickable, narrows to a caret over text fields and squeezes when
   you press. It is a top-layer popover, so it stays above the
   modal sheets and the palette. Touch devices and forced-colors mode keep the system
   pointer. */
import { refractionSupported, svgEl, CHANNEL } from './glass.js';
import { root, reduced } from './util.js';

const SIZE = 26;
const CLICKABLE = 'a[href], button:not(:disabled), [role="button"], summary, label, select, .card';
const TEXT = 'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="range"]), textarea, [contenteditable=""], [contenteditable="true"]';

/* Lens map for a d×d bead: offsets point toward the centre (R and G hold x and y, 128 is
   none), gentle in the middle, which magnifies a little, and steep toward the rim. */
function lensMap(d) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = d;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(d, d);
  const R = d / 2;
  for (let y = 0; y < d; y++) {
    for (let x = 0; x < d; x++) {
      const px = x + 0.5 - R, py = y + 0.5 - R;
      const r = Math.hypot(px, py);
      const u = Math.min(1, r / R);
      const m = Math.min(1, 0.32 * u + 0.68 * u ** 3.2);
      const gx = r ? px / r : 0, gy = r ? py / r : 0;
      const o = (y * d + x) * 4;
      img.data[o] = 128 - gx * m * 127;
      img.data[o + 1] = 128 - gy * m * 127;
      img.data[o + 2] = 128;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv.toDataURL('image/png');
}

function buildLensFilter() {
  const svg = svgEl('svg', { width: '0', height: '0', 'aria-hidden': 'true', style: 'position:absolute;pointer-events:none' });
  const defs = svgEl('defs', {}, svg);
  const filter = svgEl('filter', { id: 'gc-lens', x: '0', y: '0', width: SIZE, height: SIZE, filterUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, defs);
  svgEl('feImage', { href: lensMap(SIZE), x: '0', y: '0', width: SIZE, height: SIZE, preserveAspectRatio: 'none', result: 'map' }, filter);
  ['r', 'g', 'b'].forEach((c, i) => {
    svgEl('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: (SIZE * 0.6 * (1 - i * 0.09)).toFixed(1), xChannelSelector: 'R', yChannelSelector: 'G', result: 'd' + c }, filter);
    svgEl('feColorMatrix', { in: 'd' + c, type: 'matrix', values: CHANNEL[c], result: 'c' + c }, filter);
  });
  svgEl('feBlend', { in: 'cr', in2: 'cg', mode: 'screen', result: 'rg' }, filter);
  svgEl('feBlend', { in: 'rg', in2: 'cb', mode: 'screen' }, filter);
  document.body.appendChild(svg);
}

/* A damped spring toward `to`; returns the new [value, velocity]. */
function spring(x, v, to, k, c, dt) {
  v += ((to - x) * k - v * c) * dt;
  return [x + v * dt, v];
}

export function initCursor() {
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  if (!fine.matches || window.matchMedia('(forced-colors: active)').matches) return;

  const bead = document.createElement('div');
  bead.className = 'gc';
  bead.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bead);
  if (refractionSupported()) { buildLensFilter(); root.classList.add('gc-refract'); }

  /* In the top layer, above modal dialogs: re-show it after any dialog opens. */
  const canPop = typeof bead.showPopover === 'function';
  const raise = () => {
    if (!canPop) return;
    try { if (bead.matches(':popover-open')) bead.hidePopover(); bead.showPopover(); } catch (e) { /* not connected yet */ }
  };
  if (canPop) { bead.setAttribute('popover', 'manual'); raise(); }
  new MutationObserver((list) => {
    if (list.some((m) => m.target.tagName === 'DIALOG' && m.target.open)) raise();
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });

  root.classList.add('gc-on');

  const S = {
    tx: -100, ty: -100, x: -100, y: -100, vx: 0, vy: 0,
    st: 0, sv: 0, ang: 0,
    sx: 1, sy: 1, svx: 0, svy: 0,
    mode: 'idle', down: false, shown: false, at: 0
  };
  let raf = 0, last = 0;

  function targets() {
    if (S.mode === 'text') return [0.17, 0.92];
    const k = (S.mode === 'click' ? 1.42 : 1) * (S.down ? 0.8 : 1);
    return [k, k];
  }

  function paint() {
    const st = S.st;
    const sx = S.sx * (1 + st), sy = S.sy * (1 - st * 0.42);
    const a = S.ang;
    bead.style.transform =
      `translate3d(${(S.x - SIZE / 2).toFixed(2)}px, ${(S.y - SIZE / 2).toFixed(2)}px, 0) rotate(${a.toFixed(3)}rad) scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) rotate(${(-a).toFixed(3)}rad)`;
  }

  function tick(now) {
    const dt = Math.min(0.032, (now - last) / 1000 || 0.016);
    last = now;
    const [ax, ay] = targets();
    if (reduced()) {
      S.x = S.tx; S.y = S.ty; S.vx = S.vy = 0; S.st = 0; S.sv = 0; S.sx = ax; S.sy = ay;
      paint();
      raf = 0;
      return;
    }
    /* The position is already the pointer's. The velocity is only measured, to shape the
       stretch, and fades once the moves stop coming. */
    S.x = S.tx; S.y = S.ty;
    const fade = Math.exp(-dt * 16);
    S.vx *= fade; S.vy *= fade;
    const speed = Math.hypot(S.vx, S.vy);
    if (speed > 60) S.ang = Math.atan2(S.vy, S.vx);
    [S.st, S.sv] = spring(S.st, S.sv, Math.min(0.3, speed / 4200), 420, 26, dt);
    [S.sx, S.svx] = spring(S.sx, S.svx, ax, 330, 17, dt);
    [S.sy, S.svy] = spring(S.sy, S.svy, ay, 330, 17, dt);
    paint();
    const settled = speed < 2
      && Math.abs(S.st) < 0.002 && Math.abs(S.sv) < 0.02
      && Math.abs(S.sx - ax) < 0.002 && Math.abs(S.sy - ay) < 0.002 && Math.abs(S.svx) + Math.abs(S.svy) < 0.02;
    raf = settled ? 0 : requestAnimationFrame(tick);
  }
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  function show(on) {
    if (S.shown === on) return;
    S.shown = on;
    bead.classList.toggle('on', on);
  }

  function modeFor(t) {
    if (!(t instanceof Element)) return 'idle';
    if (t.closest(TEXT)) return 'text';
    if (t.closest(CLICKABLE)) return 'click';
    return 'idle';
  }

  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') { show(false); return; }
    const t = e.timeStamp || performance.now();
    const gap = (t - S.at) / 1000;
    if (S.shown && gap > 0.001 && gap < 0.1 && !reduced()) {
      S.vx += ((e.clientX - S.tx) / gap - S.vx) * 0.5;
      S.vy += ((e.clientY - S.ty) / gap - S.vy) * 0.5;
    } else { S.vx = S.vy = 0; }
    S.at = t;
    S.tx = S.x = e.clientX; S.ty = S.y = e.clientY;
    if (!S.shown) {
      [S.sx, S.sy] = targets();
      show(true);
    }
    /* Move now, inside the event, not on the next animation frame. */
    paint();
    wake();
  }, { passive: true });
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    if (e.target instanceof HTMLIFrameElement) { show(false); return; }
    S.mode = modeFor(e.target);
    wake();
  }, { passive: true });
  document.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') { S.down = true; wake(); } }, { passive: true });
  window.addEventListener('pointerup', () => { S.down = false; wake(); }, { passive: true });
  root.addEventListener('pointerleave', () => show(false));
  window.addEventListener('blur', () => show(false));
}
