import { $, isDark, reduced } from './util.js';

/* What the scene needs to mirror the name in its pond (src/scene/garden.js reads this): the
   canvas the name is drawn on, and a count that goes up each time it is redrawn. */
export const nameMark = { canvas: null, version: 0 };

/* Hero: "Hi, I'm Surya." set in ASCII. The words are cut from the same heavy sans as the
   page's headlines and filled with the small letters of the full name, set in that sans
   too, over a faint wash of the words themselves so they read at any size. Moonlight
   drifts across them, and the cursor is a lantern that lights the letters near it. The
   reflection is not drawn here: the pond behind the page mirrors this canvas, so it
   ripples with the water. */
export function initAscii() {
  const WORD = "Hi, I'm Surya.";
  const FILL = 'SURYATHIRUKONDA';
  const SCRAMBLE = '#%&$@*+=<>/';
  /* Ink ramps, faintest first. Night is lantern gold up to the cream of the moon; dawn is
     teal ink that deepens where the light falls. */
  const RAMP_DARK = ['#8f6c1f', '#b08525', '#d19c2f', '#f3b23c', '#ffc452', '#ffd578', '#ffe6a3', '#fff0c0', '#fff8e0'];
  const RAMP_LIGHT = ['#3f7b74', '#34706a', '#2a6662', '#215b59', '#195050', '#124547', '#0c3a3d', '#072f33', '#04252a'];
  const WASH_DARK = '#f3b23c', WASH_LIGHT = '#15484a';
  const face = () => getComputedStyle(document.documentElement).getPropertyValue('--display').trim() || '"Inter", system-ui, sans-serif';
  /* The grid: 160 characters by 22 rows, or 108 by 15 where the stage is narrow. A cell is
     0.86 of the type size wide and about 0.92 tall, close to square, so the big letters keep
     their shape. The stage's CSS aspect ratio follows from these (160 x 0.86 : 22 x 0.92). */
  const MAX_COLS = 160, MAX_ROWS = 22, CELL_W = 0.86;
  let COLS = MAX_COLS, ROWS = MAX_ROWS;
  const SUB = 6;                              /* mask pixels per cell, each way */
  const LEVELS = RAMP_DARK.length;

  const stage = $('#ascStage');
  const cv = $('#ascName');
  if (!stage || !cv) return;
  nameMark.canvas = cv;
  let ramp = isDark() ? RAMP_DARK : RAMP_LIGHT;
  const st = { running: false };
  const cover = new Float32Array(MAX_COLS * MAX_ROWS);  /* how much of each cell the words fill */
  const noise = new Float32Array(MAX_COLS * MAX_ROWS);
  for (let i = 0; i < noise.length; i++) { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; noise[i] = v - Math.floor(v); }

  /* Set the words in the headline face. (c) is a context scaled so that one unit is one
     mask pixel: SUB of them to a cell, each a little taller than wide on screen. */
  function setWords(c, mw, mh, stretch) {
    const family = face();
    c.font = `800 100px ${family}`;
    const width = c.measureText(WORD).width;
    const up = c.measureText('H').actualBoundingBoxAscent || 73;
    const down = Math.max(c.measureText('y').actualBoundingBoxDescent || 21, c.measureText(',').actualBoundingBoxDescent || 14);
    /* as large as fits both ways */
    const size = 100 * Math.min((mh - 3) / (up + down), (mw * 0.985) / (width * stretch));
    c.font = `800 ${size}px ${family}`;
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    const tall = (up + down) * size / 100;
    c.translate((mw - width * (size / 100) * stretch) / 2, (mh - tall) / 2 + up * size / 100);
    c.scale(stretch, 1);
    c.fillText(WORD, 0, 0);
  }

  /* Read the words back from a small canvas as cell coverage, and keep a full-size copy of
     them to lay under the characters as a wash. */
  function cutLetters() {
    const mw = COLS * SUB, mh = ROWS * SUB;
    const stretch = st.ch / st.cw;
    const m = document.createElement('canvas');
    m.width = mw; m.height = mh;
    const c = m.getContext('2d', { willReadFrequently: true });
    c.fillStyle = '#000';
    setWords(c, mw, mh, stretch);
    const px = c.getImageData(0, 0, mw, mh).data;
    for (let r = 0; r < ROWS; r++) {
      for (let col = 0; col < COLS; col++) {
        let a = 0;
        for (let y = 0; y < SUB; y++) for (let x = 0; x < SUB; x++) a += px[((r * SUB + y) * mw + col * SUB + x) * 4 + 3];
        cover[r * COLS + col] = a / (255 * SUB * SUB);
      }
    }
    const wash = st.wash || (st.wash = document.createElement('canvas'));
    wash.width = cv.width; wash.height = cv.height;
    const wc = wash.getContext('2d');
    wc.setTransform(cv.width / mw, 0, 0, cv.height / mh, 0, 0);
    wc.fillStyle = '#fff';
    setWords(wc, mw, mh, stretch);
    st.tinted = null;
  }
  /* The wash in the current ink. */
  function tint() {
    const t = st.tintCv || (st.tintCv = document.createElement('canvas'));
    t.width = st.wash.width; t.height = st.wash.height;
    const c = t.getContext('2d');
    c.drawImage(st.wash, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = isDark() ? WASH_DARK : WASH_LIGHT;
    c.fillRect(0, 0, t.width, t.height);
    st.tinted = t;
  }

  function measure() {
    const w = stage.clientWidth || 860;
    const h = stage.clientHeight || w / 6.8;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    COLS = w < 560 ? 108 : MAX_COLS; ROWS = w < 560 ? 15 : MAX_ROWS;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const ctx = cv.getContext('2d');
    const cw = w / COLS, ch = h / ROWS;
    const px = cw / CELL_W;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = `700 ${px.toFixed(2)}px ${face()}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    /* letters sit centred in their cells by their cap height */
    const cap = ctx.measureText('H').actualBoundingBoxAscent || px * 0.72;
    st.ctx = ctx; st.cw = cw; st.ch = ch; st.w = w; st.h = h; st.base = (ch + cap) / 2; st.dpr = dpr;
  }

  /* One list of cells per ink, so the fill colour changes nine times a frame, not per cell. */
  const cellsAt = Array.from({ length: LEVELS }, () => []);
  const put = (level, col, row, ch) => { cellsAt[Math.max(0, Math.min(LEVELS - 1, level))].push(col, row, ch); };

  /* t: seconds of motion. born: seconds since the letters began to appear (Infinity once
     settled). (pc, pr): the cursor in cells, and glow: how strongly it is felt. */
  function render(t, born, pc, pr, glow) {
    for (let i = 0; i < LEVELS; i++) cellsAt[i].length = 0;
    const tick = Math.floor(t * 18);
    /* a band of moonlight that crosses the words, leaning with the rows */
    const sweep = ((t * 13) % (COLS + 90)) - 45;

    for (let r = 0; r < ROWS; r++) {
      const fall = 0.50 + 0.24 * (1 - r / (ROWS - 1));
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c;
        const k = cover[i];
        if (k < 0.16) continue;
        const age = born - (c / COLS) * 0.75 - noise[i] * 0.4;
        if (age < 0) continue;
        const ds = (c - r * 0.9 - sweep) / 10;
        const dx = (c - pc) * 0.9, dy = r - pr;
        let light = fall + 0.40 * Math.exp(-ds * ds) + glow * 0.5 * Math.exp(-(dx * dx + dy * dy) / 30);
        /* cells the letter only grazes are fainter, which rounds its edges */
        light = Math.min(1, light) * (0.25 + 0.75 * Math.min(1, k * 1.2));
        if (age < 0.24) {
          /* still being cut: a bright scramble before the letter settles */
          put(LEVELS - 1, c, r, SCRAMBLE[(tick + i * 7) % SCRAMBLE.length]);
        } else {
          put(Math.round(light * (LEVELS - 1)), c, r, FILL[(c + r * 4) % FILL.length]);
        }
      }
    }

    const { ctx, cw, ch, base } = st;
    ctx.clearRect(0, 0, st.w, st.h);
    /* the words themselves, faintly, under the characters; stronger where the type is too
       small to carry the shape alone */
    if (!st.tinted) tint();
    ctx.globalAlpha = Math.min(0.5, (isDark() ? 0.26 : 0.34) * (cw < 4.5 ? 1.7 : 1)) * Math.min(1, Math.max(0, (born - 0.25) / 1.3));
    ctx.drawImage(st.tinted, 0, 0, st.w, st.h);
    ctx.globalAlpha = 1;
    for (let l = 0; l < LEVELS; l++) {
      const list = cellsAt[l];
      if (!list.length) continue;
      ctx.fillStyle = ramp[l];
      for (let i = 0; i < list.length; i += 3) ctx.fillText(list[i + 2], (list[i] + 0.5) * cw, list[i + 1] * ch + base);
    }
    nameMark.version++;
  }

  function boot() {
    if (!stage.clientWidth) return false;
    measure();
    cutLetters();
    const drawStill = () => render(3.2, Infinity, -99, -99, 0);

    /* Canvas 2D does not wait on webfonts: cut the letters again once the face is in. */
    const settle = () => { measure(); cutLetters(); if (reduced() || !st.running) drawStill(); };
    if (document.fonts && document.fonts.load) {
      Promise.all([document.fonts.load('800 80px "Inter"', WORD), document.fonts.load('700 12px "Inter"', FILL)]).then(settle).catch(() => {});
      document.fonts.ready.then(settle).catch(() => {});
    }
    new ResizeObserver(() => { measure(); cutLetters(); if (reduced() || !st.running) drawStill(); }).observe(stage);
    document.addEventListener('theme-change', () => {
      ramp = isDark() ? RAMP_DARK : RAMP_LIGHT;
      st.tinted = null;
      if (reduced() || !st.running) drawStill();
    });

    if (reduced()) { drawStill(); return true; }
    st.running = true;

    let clock = 0, last = performance.now(), start = -1;
    let pc = COLS / 2, pr = ROWS / 2, glow = 0, wantGlow = 0;
    document.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect();
      const inside = e.clientX > r.left - 40 && e.clientX < r.right + 40 && e.clientY > r.top - 40 && e.clientY < r.bottom + 40;
      wantGlow = inside ? 1 : 0;
      if (inside) {
        pc = (e.clientX - r.left) / st.cw;
        pr = (e.clientY - r.top) / st.ch;
      }
    }, { passive: true });
    document.addEventListener('pointerleave', () => { wantGlow = 0; });

    let live = true;
    new IntersectionObserver((es) => { live = es[0].isIntersecting; }).observe(stage);

    const frame = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock += dt;
      if (start < 0) start = clock;
      glow += (wantGlow - glow) * Math.min(1, dt * 5);
      const born = clock - start;
      render(clock, born > 2.2 ? Infinity : born, pc, pr, glow);
    };
    const loop = () => {
      if (live && !document.hidden && !reduced()) frame();
      else last = performance.now();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    return true;
  }

  if (!boot()) {
    const ro = new ResizeObserver(() => { if (boot()) ro.disconnect(); });
    ro.observe(stage);
  }
}
