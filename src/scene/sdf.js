/* ---------------------------------------------------------------------------
   A signed distance field of a line of text, for the glass name in the scene.

   The text is drawn to a canvas one glyph at a time (so each letter's extent is
   known and can be animated on its own), then the canvas alpha is turned into
   exact Euclidean distances with the Felzenszwalb-Huttenlocher transform. Edge
   pixels are seeded from their coverage (as tiny-sdf does) so the outline stays
   sub-pixel accurate. Distances are in canvas pixels: negative inside the ink,
   positive outside, clamped to [-maxIn, maxOut].
   --------------------------------------------------------------------------- */

const INF = 1e20;

/* 1D squared-distance transform of f (length n) into d, using scratch v and z. */
function edt1d(f, d, v, z, n) {
  let k = 0;
  v[0] = 0; z[0] = -INF; z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s;
    do {
      const r = v[k];
      s = (f[q] - f[r] + q * q - r * r) / (2 * (q - r));
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q; z[k] = s; z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const r = q - v[k];
    d[q] = f[v[k]] + r * r;
  }
}

/* In-place 2D squared-distance transform of grid (w x h). */
function edt2d(grid, w, h) {
  const n = Math.max(w, h);
  const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    edt1d(f, d, v, z, h);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) f[x] = grid[row + x];
    edt1d(f, d, v, z, w);
    for (let x = 0; x < w; x++) grid[row + x] = d[x];
  }
}

/* Box blur in place (horizontal, then vertical), clamped at the edges. Run twice it is
   close to a Gaussian; on a distance field it rounds off the crease along each stroke's
   centre line, so inflated strokes come out soft instead of ridged. */
function blur(data, w, h, r) {
  const tmp = new Float32Array(data.length), n = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let acc = 0;
    for (let x = -r; x <= r; x++) acc += data[row + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = acc / n;
      acc += data[row + Math.min(w - 1, x + r + 1)] - data[row + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      data[y * w + x] = acc / n;
      acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
}

/**
 * @returns {{ data: Float32Array, width: number, height: number, ink: {x0,x1,y0,y1},
 *             letters: {x0: number, x1: number, cx: number}[] }}
 * Letter and ink extents are in canvas pixels, x from the left, y from the top.
 */
export function textSDF(text, { family, weight = 800, size, spacing = 0, pad = 48, maxIn = 48, maxOut = 48, soften = 0 }) {
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = `${weight} ${size}px ${family}`;
  const glyphs = [...text].map((ch) => ({ ch, m: probe.measureText(ch) }));
  const whole = probe.measureText(text);
  const ascent = Math.ceil(whole.actualBoundingBoxAscent);
  const descent = Math.ceil(whole.actualBoundingBoxDescent);

  /* Lay the glyphs out by advance, plus extra tracking for gaps the letters can move in. */
  let pen = 0, inkL = Infinity, inkR = -Infinity;
  const placed = glyphs.map(({ ch, m }, i) => {
    const x = pen;
    pen += m.width + (i < glyphs.length - 1 ? spacing : 0);
    const l = x - m.actualBoundingBoxLeft, r = x + m.actualBoundingBoxRight;
    inkL = Math.min(inkL, l); inkR = Math.max(inkR, r);
    return { ch, x, l, r };
  });
  const width = Math.ceil(inkR - inkL) + pad * 2;
  const height = ascent + descent + pad * 2;
  const ox = pad - inkL, base = pad + ascent;

  const cv = document.createElement('canvas');
  cv.width = width; cv.height = height;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.font = probe.font;
  ctx.fillStyle = '#000';
  ctx.textBaseline = 'alphabetic';
  placed.forEach((g) => ctx.fillText(g.ch, ox + g.x, base));
  const alpha = ctx.getImageData(0, 0, width, height).data;

  const N = width * height;
  const outer = new Float64Array(N), inner = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const a = alpha[i * 4 + 3] / 255;
    if (a >= 1) { outer[i] = 0; inner[i] = INF; }
    else if (a <= 0) { outer[i] = INF; inner[i] = 0; }
    else {
      const d = 0.5 - a;
      outer[i] = d > 0 ? d * d : 0;
      inner[i] = d < 0 ? d * d : 0;
    }
  }
  edt2d(outer, width, height);
  edt2d(inner, width, height);
  const data = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const d = Math.sqrt(outer[i]) - Math.sqrt(inner[i]);
    data[i] = Math.max(-maxIn, Math.min(maxOut, d));
  }
  if (soften > 0) { blur(data, width, height, soften); blur(data, width, height, soften); }

  return {
    data, width, height,
    ink: { x0: pad, x1: width - pad, y0: pad, y1: height - pad },
    letters: placed.map((g) => ({ x0: ox + g.l, x1: ox + g.r, cx: ox + (g.l + g.r) / 2 }))
  };
}

/* Bilinear lookup into a field from textSDF, in its own pixel coordinates (y from the top). */
export function sampleSDF(f, x, y) {
  const fx = Math.max(0, Math.min(f.width - 1.001, x - 0.5));
  const fy = Math.max(0, Math.min(f.height - 1.001, y - 0.5));
  const x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0;
  const i = y0 * f.width + x0, d = f.data;
  const a = d[i] + (d[i + 1] - d[i]) * tx;
  const b = d[i + f.width] + (d[i + f.width + 1] - d[i + f.width]) * tx;
  return a + (b - a) * ty;
}
