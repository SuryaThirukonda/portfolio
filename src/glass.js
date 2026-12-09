/* Liquid glass refraction.
   Every [data-lg] element gets its own SVG filter: a displacement map shaped like the
   element's rounded rectangle bends the backdrop near the edges (strongest at the rim,
   flat in the middle), with the red, green and blue channels bent by slightly different
   amounts for a touch of dispersion. Chromium is the only engine that runs SVG filters
   inside backdrop-filter, so everywhere else keeps the frosted-glass CSS from .lg. */

const NS = 'http://www.w3.org/2000/svg';

export function refractionSupported() {
  const brands = navigator.userAgentData && navigator.userAgentData.brands;
  if (!brands || !brands.some((b) => /Chromium|Google Chrome|Microsoft Edge/.test(b.brand))) return false;
  if (window.matchMedia('(prefers-reduced-transparency: reduce)').matches) return false;
  return true;
}

/* Displacement map for a w×h rounded rectangle of radius r. R and G hold the x and y
   offset (128 = none); offsets point inward and grow toward the rim over `bevel` px. */
const mapCache = new Map();
function displacementMap(w, h, r, bevel) {
  const key = `${w}x${h}r${r}b${bevel}`;
  if (mapCache.has(key)) return mapCache.get(key);
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const cx = w / 2, cy = h / 2;
  const hx = cx - r, hy = cy - r;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - cx, py = y + 0.5 - cy;
      const qx = Math.abs(px) - hx, qy = Math.abs(py) - hy;
      let dist, gx, gy;
      if (qx > 0 && qy > 0) {
        const l = Math.hypot(qx, qy) || 1;
        dist = l - r; gx = (qx / l) * Math.sign(px); gy = (qy / l) * Math.sign(py);
      } else if (qx > qy) {
        dist = qx - r; gx = Math.sign(px); gy = 0;
      } else {
        dist = qy - r; gx = 0; gy = Math.sign(py);
      }
      const inside = -dist;
      const o = (y * w + x) * 4;
      let m = 0;
      if (inside < bevel) {
        const t = 1 - Math.max(0, inside) / bevel;
        m = t * t * (1.6 - 0.6 * t);
      }
      d[o] = 128 - gx * m * 127;
      d[o + 1] = 128 - gy * m * 127;
      d[o + 2] = 128;
      d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const url = cv.toDataURL('image/png');
  if (mapCache.size > 40) mapCache.clear();
  mapCache.set(key, url);
  return url;
}

export const CHANNEL = {
  r: '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0',
  g: '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0',
  b: '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0'
};

export function svgEl(tag, attrs, parent) {
  const n = document.createElementNS(NS, tag);
  Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
  if (parent) parent.appendChild(n);
  return n;
}

export function initGlass() {
  if (!refractionSupported()) return;
  const svg = svgEl('svg', { width: '0', height: '0', 'aria-hidden': 'true', style: 'position:absolute;pointer-events:none' });
  const defs = svgEl('defs', {}, svg);
  document.body.appendChild(svg);
  let n = 0;

  function attach(node) {
    const id = 'lg-' + (++n);
    const filter = svgEl('filter', { id, x: '0', y: '0', filterUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, defs);
    const feImg = svgEl('feImage', { x: '0', y: '0', preserveAspectRatio: 'none', result: 'map' }, filter);
    const disp = ['r', 'g', 'b'].map((c) => {
      const dm = svgEl('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', xChannelSelector: 'R', yChannelSelector: 'G', result: 'd' + c }, filter);
      svgEl('feColorMatrix', { in: 'd' + c, type: 'matrix', values: CHANNEL[c], result: 'c' + c }, filter);
      return dm;
    });
    svgEl('feBlend', { in: 'cr', in2: 'cg', mode: 'screen', result: 'rg' }, filter);
    svgEl('feBlend', { in: 'rg', in2: 'cb', mode: 'screen' }, filter);

    let built = '';
    let settle = 0;
    function update() {
      const w = Math.round(node.offsetWidth), h = Math.round(node.offsetHeight);
      if (!w || !h) return;
      const cs = getComputedStyle(node);
      const r = Math.min(parseFloat(cs.borderTopLeftRadius) || 0, h / 2, w / 2);
      const blur = (parseFloat(cs.getPropertyValue('--lg-blur')) || 14) * 0.45;
      const sat = cs.getPropertyValue('--lg-sat').trim() || '180%';
      const strength = Math.min(46, Math.max(14, h * 0.5));
      ['width', 'height'].forEach((k, i) => {
        const v = String(i ? h : w);
        filter.setAttribute(k, v);
        feImg.setAttribute(k, v);
      });
      disp.forEach((dm, i) => dm.setAttribute('scale', (strength * (1 - i * 0.07)).toFixed(1)));
      /* Sizes that change every frame (a pane while the window is being resized) stretch
         the last map and rebuild it once they settle. */
      const key = `${w}x${h}`;
      const build = () => {
        built = key;
        feImg.setAttribute('href', displacementMap(w, h, Math.round(r), Math.round(Math.max(8, Math.min(r * 0.95, h * 0.36)))));
      };
      if (!built) build();
      else if (key !== built) { clearTimeout(settle); settle = setTimeout(build, 140); }
      node.style.setProperty('--lg-filter', `url(#${id}) blur(${blur.toFixed(1)}px) saturate(${sat}) brightness(1.03)`);
    }
    new ResizeObserver(update).observe(node);
    update();
  }

  document.querySelectorAll('[data-lg]').forEach(attach);
  document.documentElement.classList.add('lg-refract');
}
