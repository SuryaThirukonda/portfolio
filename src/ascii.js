import { $, isDark, reduced } from './util.js';

/* Hero: 5x7 glyphs for S U R Y A, extruded and rotated as a character-rendered 3D solid. */
export function initAscii() {
  const GLYPHS = {
    S: ['01110', '10001', '10000', '01110', '00001', '10001', '01110'],
    U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
    R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
    Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
    A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001']
  };
  const WORD = 'SURYA';
  const SHADE = ' .:-=+*#%@';
  /* Ember ramps: burnt ink on cream, and the wallpaper's glow (deep red to white-hot) on black. */
  const RAMP_LIGHT = ['#faf6f1', '#ead7c6', '#d9b79c', '#c99374', '#b5704f', '#9a5236', '#7c3a22', '#5e2815', '#41190c', '#2a0f06'];
  const RAMP_DARK = ['#000000', '#3a0d05', '#5c1607', '#82200a', '#a8300d', '#cf4512', '#f0621a', '#ff8c2e', '#ffc06b', '#fff1d6'];
  const FONT = '"SF Mono", SFMono-Regular, ui-monospace, Menlo, Monaco, Consolas, monospace';
  const DIST = 38, DEPTH = 1.6, STEP = 1 / 6;
  const SPAN = WORD.length * 6 - 1;
  const CX = (SPAN - 1) / 2;
  const LIGHT = [-0.40, -0.50, -0.77];
  /* About 130 characters across, whatever the pane's width, so the letters keep the same grain. */
  const COLS = 130, FONT_MIN = 6, FONT_MAX = 9.5, CELL_RATIO = 1.735, FILL = 0.97;
  const BASE_TILT = 0.13, MAX_YAW = 0.62, MAX_PITCH = 0.42;
  const IDLE_YAW = 0.50, REACH_YAW = 0.56, REACH_PITCH = 0.44;

  const stage = $('#ascStage');
  const cv = $('#ascName');
  let ramp = isDark() ? RAMP_DARK : RAMP_LIGHT;
  const st = {};

  /* Is the glyph plane lit at (u, v)? u runs across the word in glyph columns, v down 0..6. */
  function lit(u, v) {
    const gi = Math.floor(u / 6);
    const gc = u - gi * 6;
    if (gi < 0 || gi >= WORD.length || gc > 4.999) return false;
    const r = Math.floor(v);
    if (r < 0 || r > 6) return false;
    return GLYPHS[WORD[gi]][r][Math.floor(gc)] === '1';
  }

  /* Build the solid once: two caps plus the extrusion walls along the glyph
     silhouette. Interior volume is never visible, so only these are sampled. */
  function buildSurface() {
    const caps = [], walls = [];
    for (let u = 0; u < SPAN; u += STEP) {
      for (let v = 0; v < 7; v += STEP) {
        if (!lit(u, v)) continue;
        const x = u - CX, y = v - 3;
        caps.push(x, y);
        const l = !lit(u - STEP, v), r = !lit(u + STEP, v);
        const t = !lit(u, v - STEP), b = !lit(u, v + STEP);
        if (!(l || r || t || b)) continue;
        let nx = (r ? 1 : 0) - (l ? 1 : 0);
        let ny = (b ? 1 : 0) - (t ? 1 : 0);
        const m = Math.hypot(nx, ny) || 1;
        nx /= m; ny /= m;
        for (let z = 0; z <= DEPTH; z += 0.12) walls.push(x, y, z, nx, ny);
      }
    }
    return { caps: Float32Array.from(caps), walls: Float32Array.from(walls) };
  }

  function measure() {
    const w = stage.clientWidth || 900;
    const hh = stage.clientHeight || 300;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(hh * dpr);
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const px = Math.max(FONT_MIN, Math.min(FONT_MAX, w / (COLS * 0.602)));
    ctx.font = '600 ' + px.toFixed(2) + 'px ' + FONT;
    ctx.textBaseline = 'top';
    st.ctx = ctx;
    /* Derive the cell from the font actually in use, so runs sit on the grid
       instead of drifting against a guessed advance width. */
    const cw = ctx.measureText('M').width || 5.42;
    const ch = cw * CELL_RATIO;
    st.cw = cw; st.ch = ch; st.w = w; st.h = hh;
    st.cols = Math.max(40, Math.floor(w / cw));
    st.rows = Math.max(14, Math.floor(hh / ch));
    st.ox = (w - st.cols * cw) / 2;
    st.oy = (hh - st.rows * ch) / 2;
    st.SX = (st.cols * FILL / SPAN) * DIST;
    st.SY = st.SX * (cw / ch);
    st.zbuf = new Float32Array(st.cols * st.rows);
    st.sbuf = new Uint8Array(st.cols * st.rows);
  }

  function render(surface, yaw, pitch) {
    const { caps, walls } = surface;
    const [LX, LY, LZ] = LIGHT;
    const { cols, rows, SX, SY, zbuf, sbuf } = st;
    zbuf.fill(1e9); sbuf.fill(0);
    const ca = Math.cos(yaw), sa = Math.sin(yaw);
    const ct = Math.cos(pitch), sp = Math.sin(pitch);
    const hx = cols / 2, hy = rows / 2;

    const put = (x, y, z, nx, ny, nz) => {
      const rx = x * ca + z * sa;
      const rz0 = z * ca - x * sa;
      const ry = y * ct - rz0 * sp;
      const rz = y * sp + rz0 * ct;
      const depth = rz + DIST;
      const k = 1 / depth;
      const px = (hx + rx * k * SX) | 0;
      const py = (hy + ry * k * SY) | 0;
      if (px < 0 || px >= cols || py < 0 || py >= rows) return;
      const o = py * cols + px;
      if (depth >= zbuf[o]) return;
      zbuf[o] = depth;
      const mx = nx * ca + nz * sa;
      const mz0 = nz * ca - nx * sa;
      const my = ny * ct - mz0 * sp;
      const mz = ny * sp + mz0 * ct;
      let d = mx * LX + my * LY + mz * LZ;
      if (d < 0) d = 0;
      sbuf[o] = 1 + Math.min(8, Math.round((0.16 + 0.84 * d) * 8));
    };

    for (let i = 0; i < caps.length; i += 2) {
      put(caps[i], caps[i + 1], 0, 0, 0, -1);
      put(caps[i], caps[i + 1], DEPTH, 0, 0, 1);
    }
    for (let i = 0; i < walls.length; i += 5) put(walls[i], walls[i + 1], walls[i + 2], walls[i + 3], walls[i + 4], 0);

    /* Paint: one fillStyle change per run of equal shade, not per cell.
       Each character is placed on its own cell so runs cannot drift. */
    const { ctx, cw, ch } = st;
    ctx.clearRect(0, 0, st.w, st.h);
    for (let y = 0; y < rows; y++) {
      const ty = st.oy + y * ch;
      let g0 = 0, startX = 0;
      for (let x = 0; x <= cols; x++) {
        const g = x < cols ? sbuf[y * cols + x] : -1;
        if (g === g0) continue;
        if (g0 > 0) {
          ctx.fillStyle = ramp[g0];
          const glyph = SHADE[g0];
          for (let i = startX; i < x; i++) ctx.fillText(glyph, st.ox + i * cw, ty);
        }
        g0 = g; startX = x;
      }
    }
  }

  function boot() {
    if (!stage.clientWidth) return false;
    const surface = buildSurface();
    measure();
    const drawStatic = () => render(surface, -0.35, BASE_TILT);

    /* Canvas 2D does not wait on webfonts: remeasure once fonts settle. */
    const remeasure = () => { measure(); if (reduced() || !st.running) drawStatic(); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure).catch(() => {});
    new ResizeObserver(remeasure).observe(stage);
    document.addEventListener('theme-change', () => {
      ramp = isDark() ? RAMP_DARK : RAMP_LIGHT;
      if (reduced() || !st.running) drawStatic();
    });

    if (reduced()) { drawStatic(); return true; }
    st.running = true;

    let clock = 0, last = performance.now();
    let ptrX = 0, ptrY = 0, hover = 0, wantHover = 0;
    let yaw = 0, pitch = BASE_TILT;
    document.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect();
      /* Reactive band: the full width of the page, from the top down to the stage's bottom edge. */
      wantHover = e.clientY < r.bottom && e.clientY > r.top - 400 ? 1 : 0;
      ptrX = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2)));
      ptrY = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 2)));
    });
    document.addEventListener('pointerleave', () => { wantHover = 0; });

    let live = true;
    new IntersectionObserver((es) => { live = es[0].isIntersecting; }).observe(stage);

    const frame = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock += dt;
      hover += (wantHover - hover) * Math.min(1, dt * 3.5);
      /* Idle: a slow left-to-right pan with a second harmonic, damped while the cursor leads. */
      const idleYaw = IDLE_YAW * Math.sin(clock * 0.40) + 0.055 * Math.sin(clock * 0.93 + 1.3);
      const idlePitch = 0.05 * Math.sin(clock * 0.31 + 0.4);
      let tYaw = idleYaw * (1 - hover * 0.72) + ptrX * REACH_YAW * hover;
      let tPitch = BASE_TILT + idlePitch * (1 - hover * 0.6) - ptrY * REACH_PITCH * hover;
      tYaw = Math.max(-MAX_YAW, Math.min(MAX_YAW, tYaw));
      tPitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, tPitch));
      const ease = Math.min(1, dt * 4.5);
      yaw += (tYaw - yaw) * ease;
      pitch += (tPitch - pitch) * ease;
      render(surface, yaw, pitch);
    };
    const loop = () => {
      if (live && !document.hidden && !reduced()) frame();
      else last = performance.now();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    return true;
  }

  /* Layout may not be settled on the first tick; retry briefly. */
  let tries = 0;
  const attempt = () => { if (!boot() && tries++ < 300) setTimeout(attempt, 33); };
  attempt();
}
