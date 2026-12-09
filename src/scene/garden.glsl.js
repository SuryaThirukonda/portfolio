/* GLSL for the garden scene (WebGL 2). One fragment shader draws the whole print:
   flat layers with thin keylines, built from distance functions, so every edge stays
   crisp at any size and the water can mirror the land by evaluating it a second time.
   Past the far water the pond is seen from above: koi, marbled ink and lily pads that
   the page scrolls across. The hero's name, which the page draws, is mirrored in the
   water from a texture of its canvas. */

export const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const FRAG = `#version 300 es
precision highp float;
out vec4 fragColor;

uniform vec2 uRes;       // drawing buffer, device px
uniform float uDpr;      // device px per CSS px
uniform float uTime;
uniform float uLight;    // 0 night, 1 dawn
uniform vec4 uView;      // anchor x, anchor y (screen, in screen heights), scale, aspect
uniform vec2 uCam;       // x: sideways drift for parallax, y: vertical shift of the whole print
uniform vec4 uMoon;      // x, y, radius, halo
uniform vec3 uPtr;       // pointer (design space), amount
uniform vec4 uRip[8];    // x, y, start time, strength
uniform vec4 uPad[12];   // x, y, radius, rotation
uniform vec4 uPadB[12];  // flower size, bloom, tone, alpha
uniform vec3 uFly[12];   // x, y, brightness
uniform vec3 uPal[18];
uniform float uPond;     // how far the page has travelled across the near water, design units
uniform vec4 uKoi[6];    // x, y (on the near water), heading, tail phase
uniform vec4 uKoiB[6];   // length, pattern, how hard it is turning, alpha
uniform vec4 uName;      // the name on the page: left, foot, width, height (design units; width 0 when away)
uniform sampler2D uNameTex;  // its canvas, premultiplied, bottom row first

#define PAL(i) uPal[i]
/* 0 sky top, 1 sky, 2 horizon, 3 moon, 4 halo, 5 far trees, 6 middle trees, 7 near trees,
   8 ink, 9 darkest ink, 10 keyline, 11 gold, 12 hot gold, 13 coral, 14 pad, 15 pad light,
   16 water, 17 petal */

const float H = 0.34;    // waterline, design space (1 unit = one screen height at scale 1)
const float FX = 1.21;   // where the composition is centred
const float SQ = 0.36;   // how much the water plane is foreshortened
const float PI = 3.14159265;
const float TAU = 6.2831853;

float K;                 // design units to device px
float LW;                // keyline width, device px

float h11(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h11(i), h11(i + 1.0), f); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}

/* Coverage of a shape from its signed distance, and a keyline just inside its edge. */
float cov(float d) { return clamp(0.5 - d * K, 0.0, 1.0); }
float lin(float d, float w) { return clamp(0.5 + 0.5 * w - abs(d * K + 0.5 * w), 0.0, 1.0); }

float sdBox(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float sdSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
/* A pad of pine foliage: lobed on top, cut flat underneath. p is from the middle of its base. */
float sdCloud(vec2 p, float w) {
  float d = length(p - vec2(0.0, 0.30 * w)) - 0.46 * w;
  d = min(d, length(p - vec2(-0.54 * w, 0.12 * w)) - 0.34 * w);
  d = min(d, length(p - vec2(0.54 * w, 0.12 * w)) - 0.34 * w);
  d = min(d, length(p - vec2(-0.27 * w, 0.27 * w)) - 0.38 * w);
  d = min(d, length(p - vec2(0.27 * w, 0.27 * w)) - 0.38 * w);
  return max(d, -p.y);
}

/* Tree lines: rounded crowns of random size on a rolling base, and the odd cedar. */
float scallop(float x, float seed) {
  float i = floor(x), a = 0.0;
  for (int j = -1; j <= 1; j++) {
    float c = i + float(j);
    float r = 0.5 + 0.5 * h11(c + seed);
    float o = c + 0.5 + (h11(c * 1.7 + seed + 3.1) - 0.5) * 0.5;
    float u = (x - o) / (0.75 * r);
    a = max(a, sqrt(max(0.0, 1.0 - u * u)) * r);
  }
  return a;
}
float spikes(float x, float seed) {
  float i = floor(x), a = 0.0;
  for (int j = -1; j <= 1; j++) {
    float c = i + float(j);
    float r = h11(c * 2.3 + seed);
    float o = c + 0.5 + (h11(c + seed * 1.3) - 0.5) * 0.6;
    float u = abs(x - o) / 0.40;
    a = max(a, (1.0 - pow(u, 0.75)) * step(0.5, r) * (0.5 + 0.5 * r));
  }
  return a;
}
/* Each line rises into stands of trees and falls away between them, so the glow on the
   horizon shows through the gaps. */
float ridgeFar(float x) {
  float stand = smoothstep(0.22, 0.72, n1(x * 1.05 + 3.0));
  return 0.030 + (0.035 + 0.150 * stand) * (0.42 + 0.58 * scallop(x * 6.0, 11.0)) + 0.022 * scallop(x * 15.0 + 2.0, 4.0);
}
float ridgeMid(float x) {
  float stand = smoothstep(0.30, 0.75, n1(x * 1.6 + 9.4));
  return 0.018 + (0.020 + 0.075 * stand) * (0.40 + 0.60 * scallop(x * 9.0 + 0.4, 27.0)) + 0.085 * spikes(x * 4.6, 5.0) * (0.35 + 0.65 * stand);
}
float ridgeNear(float x, float frame) {
  float low = 0.010 + 0.024 * scallop(x * 13.0, 41.0) * n1(x * 2.0 + 1.0);
  float tall = frame * (0.16 + 0.20 * scallop(x * 5.5, 63.0) + 0.09 * scallop(x * 13.0, 7.0));
  return low + tall;
}

/* A cloud-pruned pine, base at the origin, s tall. */
float sdPine(vec2 p, float s, float flip, float lean) {
  p /= s;
  p.x *= flip;
  p.x -= lean * p.y * p.y;
  if (abs(p.x) > 0.74 || p.y < -0.06 || p.y > 1.26) return s;
  float d = sdSeg(p, vec2(0.0, -0.04), vec2(0.06, 0.22), 0.046, 0.036);
  d = min(d, sdSeg(p, vec2(0.06, 0.22), vec2(-0.03, 0.46), 0.036, 0.028));
  d = min(d, sdSeg(p, vec2(-0.03, 0.46), vec2(0.05, 0.70), 0.028, 0.020));
  d = min(d, sdSeg(p, vec2(0.05, 0.70), vec2(0.0, 0.90), 0.020, 0.012));
  d = min(d, sdSeg(p, vec2(0.05, 0.22), vec2(-0.32, 0.31), 0.016, 0.010));
  d = min(d, sdSeg(p, vec2(-0.02, 0.42), vec2(0.31, 0.45), 0.015, 0.010));
  d = min(d, sdSeg(p, vec2(0.02, 0.60), vec2(-0.25, 0.61), 0.013, 0.009));
  d = min(d, sdSeg(p, vec2(0.04, 0.71), vec2(0.22, 0.75), 0.012, 0.008));
  d = min(d, sdCloud(p - vec2(-0.34, 0.29), 0.17));
  d = min(d, sdCloud(p - vec2(0.33, 0.43), 0.19));
  d = min(d, sdCloud(p - vec2(-0.27, 0.59), 0.15));
  d = min(d, sdCloud(p - vec2(0.24, 0.73), 0.14));
  d = min(d, sdCloud(p - vec2(0.0, 0.87), 0.18));
  return d * s;
}

/* A five-storey pagoda, base centred on the origin, s tall. wd is the distance to its lit screens. */
float sdPagoda(vec2 p, float s, out float wd) {
  p /= s;
  wd = 1.0;
  if (abs(p.x) > 0.30 || p.y < -0.03 || p.y > 1.04) return s;
  float ax = abs(p.x);
  float d = sdBox(p - vec2(0.0, 0.018), vec2(0.20, 0.018));
  for (int k = 0; k < 5; k++) {
    float fk = float(k);
    float y0 = 0.036 + fk * 0.158;
    float bw = 0.118 - fk * 0.015;
    d = min(d, sdBox(p - vec2(0.0, y0 + 0.045), vec2(bw, 0.045)));
    wd = min(wd, sdBox(p - vec2(0.0, y0 + 0.046), vec2(bw * 0.80, 0.022)));
    float rw = 0.245 - fk * 0.030;
    float u = ax / rw;
    float ry = p.y - (y0 + 0.088);
    float top = 0.062 * pow(max(1.0 - u, 0.0), 1.7) + 0.020 * u * u * u * u + 0.010;
    float bot = -0.004 + 0.022 * u * u * u;
    d = min(d, max(ax - rw, max(ry - top, bot - ry)));
  }
  d = min(d, sdSeg(p, vec2(0.0, 0.80), vec2(0.0, 1.0), 0.006, 0.003));
  for (int k = 0; k < 4; k++) {
    float fk = float(k);
    d = min(d, sdBox(p - vec2(0.0, 0.855 + fk * 0.03), vec2(0.018 - fk * 0.003, 0.004)));
  }
  wd *= s;
  return d * s;
}

/* An arched bridge: a ring of deck, a rail above it and posts between. */
float sdBridge(vec2 p, vec2 c, float R) {
  vec2 q = p - c;
  float l = length(q);
  if (abs(l - R) > 0.05) return 1.0;
  float d = abs(l - R) - 0.0065;
  d = min(d, abs(l - (R + 0.021)) - 0.0022);
  float stepA = 0.028 / R;
  float a = atan(q.x, q.y);
  float post = max(abs((fract(a / stepA) - 0.5) * stepA) * l - 0.0020, abs(l - (R + 0.011)) - 0.010);
  return min(d, post);
}

/* Everything above the water. The water calls this too, with the point mirrored. */
vec3 landscape(vec2 p) {
  float y = p.y - H;
  float cx = uCam.x;
  float night = 1.0 - uLight;
  float sx = ((p.x - FX) * uView.z + uView.x) / uView.w;

  /* sky */
  float sv = y + 0.03 * n1(p.x * 1.3 + 2.0);
  vec3 sky = mix(PAL(1), PAL(0), smoothstep(0.06, 0.66, sv));
  vec3 col = mix(sky, PAL(2), smoothstep(0.27, 0.035, y) * 0.97);

  /* stars */
  vec2 sg = p * 44.0;
  vec2 sid = floor(sg);
  float sr = h21(sid);
  if (sr > 0.975) {
    vec2 so = vec2(h21(sid + 3.1), h21(sid + 7.7)) * 0.6 + 0.2;
    float tw = 0.55 + 0.45 * sin(uTime * (0.8 + sr * 2.0) + sr * 90.0);
    col += PAL(3) * smoothstep(0.10, 0.0, length(fract(sg) - so)) * tw * smoothstep(0.16, 0.34, y) * night * 0.85;
  }

  /* moon (a low red sun at dawn) */
  vec2 mp = p - uMoon.xy;
  mp.x += cx * 0.012;
  float dm = length(mp) - uMoon.z;
  float halo = exp(-max(dm, 0.0) * 5.5) * 0.40 + exp(-max(dm, 0.0) * 24.0) * 0.32;
  col = mix(col, PAL(4), clamp(halo * uMoon.w, 0.0, 1.0) * mix(0.62, 0.8, uLight));
  vec3 mcol = PAL(3) * (1.0 - 0.07 * vnoise(mp * 30.0 + 3.0) - 0.05 * smoothstep(-0.4, 0.9, (mp.x - mp.y) / uMoon.z));
  col = mix(col, mcol, cov(dm));

  /* cloud bands, drawn as contours */
  for (int i = 0; i < 5; i++) {
    vec4 b = vec4(0.0);
    if (i == 0) b = vec4(0.55, 0.865, 0.42, 0.030);
    else if (i == 1) b = vec4(1.52, 0.800, 0.34, 0.022);
    else if (i == 2) b = vec4(1.02, 0.655, 0.46, 0.016);
    else if (i == 3) b = vec4(0.18, 0.630, 0.30, 0.020);
    else b = vec4(1.95, 0.600, 0.30, 0.024);
    float fi = float(i);
    if (abs(p.y - b.y) > 0.07) continue;
    float P = 2.9;
    vec2 q = vec2(mod(p.x + cx * 0.03 - b.x - uTime * 0.004 * (1.0 + 0.3 * fi) + 0.5 * P, P) - 0.5 * P, p.y - b.y);
    q.y += 0.010 * sin(q.x * 7.0 + fi * 2.0);
    float d = sdBox(q, vec2(b.z, 0.0)) - b.w * (0.72 + 0.28 * sin(q.x * 19.0 + fi * 5.0));
    col = mix(col, mix(sky, PAL(10), 0.07), cov(d) * (i == 2 ? 0.86 : 0.45));
    col = mix(col, PAL(10), lin(d, LW) * 0.36 * mix(1.0, 0.5, uLight));
    col = mix(col, PAL(10), lin(d + 0.011, LW) * 0.14 * mix(1.0, 0.5, uLight));
  }

  float e = 1.5 / K;

  /* far trees, thinned by mist near the water */
  if (y < 0.26) {
    float x = p.x + cx * 0.06;
    float h = ridgeFar(x);
    float d = (y - h) / sqrt(1.0 + pow((ridgeFar(x + e) - h) / e, 2.0));
    col = mix(col, PAL(5), cov(d) * 0.92);
    col = mix(col, PAL(10), lin(d, LW) * 0.22);
    col = mix(col, PAL(2), smoothstep(0.11, 0.0, y) * 0.34 * cov(d));
  }
  /* middle trees */
  if (y < 0.24) {
    float x = p.x + cx * 0.10;
    float h = ridgeMid(x);
    float d = (y - h) / sqrt(1.0 + pow((ridgeMid(x + e) - h) / e, 2.0));
    col = mix(col, PAL(6), cov(d));
    col = mix(col, PAL(10), lin(d, LW) * 0.30);
    col = mix(col, PAL(2), smoothstep(0.05, 0.0, y) * 0.16 * cov(d));
  }

  /* the islands: a pagoda between two pines, a bridge to an islet with a lantern */
  vec2 pi = vec2(p.x + cx * 0.16, p.y);
  if (pi.x > 0.74 && pi.x < 1.86 && y < 0.50) {
    float isl = y - 0.036 * max(0.0, 1.0 - pow((pi.x - 1.45) / 0.27, 2.0));
    float islet = y - 0.024 * max(0.0, 1.0 - pow((pi.x - 0.955) / 0.105, 2.0));

    /* pine behind the pagoda */
    float dT = sdPine(pi - vec2(1.615, H + 0.022), 0.30, -1.0, 0.10);
    col = mix(col, PAL(8), cov(dT));
    col = mix(col, PAL(10), lin(dT, LW) * 0.50);

    /* pagoda */
    float wd;
    vec2 pg = pi - vec2(1.42, H + 0.034);
    float dP = sdPagoda(pg, 0.41, wd);
    col = mix(col, PAL(8), cov(dP));
    float mull = smoothstep(0.08, 0.20, abs(fract(pg.x / 0.0105) - 0.5));
    vec3 lit = mix(PAL(11), PAL(12), 0.35 + 0.35 * sin(uTime * 0.7 + pg.y * 40.0) * night);
    col = mix(col, lit, cov(wd) * (0.45 + 0.55 * mull));
    col = mix(col, PAL(10), lin(dP, LW) * 0.55);
    col += PAL(11) * exp(-max(wd, 0.0) * 55.0) * 0.20 * mix(1.0, 0.25, uLight);

    /* bridge */
    float dB = sdBridge(pi, vec2(1.115, H - 0.045), 0.165);
    col = mix(col, PAL(13), cov(dB));
    col = mix(col, mix(PAL(13), PAL(10), 0.55), lin(dB, LW) * 0.6);

    /* islands and what stands on them */
    float dI = min(isl, islet);
    col = mix(col, PAL(8), cov(dI));
    col = mix(col, PAL(10), lin(dI, LW) * 0.50);

    float dT2 = sdPine(pi - vec2(1.265, H + 0.020), 0.235, 1.0, 0.34);
    dT2 = min(dT2, sdPine(pi - vec2(0.925, H + 0.018), 0.165, -1.0, 0.22));
    col = mix(col, PAL(9), cov(dT2));
    col = mix(col, PAL(10), lin(dT2, LW) * 0.55);

    /* stone lantern */
    vec2 pl = pi - vec2(1.005, H + 0.019);
    float dL = sdBox(pl - vec2(0.0, 0.012), vec2(0.0035, 0.012));
    dL = min(dL, sdBox(pl - vec2(0.0, 0.040), vec2(0.015, 0.003)));
    dL = min(dL, length(pl - vec2(0.0, 0.047)) - 0.0045);
    float dLw = sdBox(pl - vec2(0.0, 0.031), vec2(0.008, 0.007));
    col = mix(col, PAL(9), cov(min(dL, dLw - 0.002)));
    col = mix(col, PAL(12), cov(dLw));
    col += PAL(11) * exp(-max(dLw, 0.0) * 70.0) * 0.30 * mix(1.0, 0.25, uLight);
  }

  /* near trees: low along the shore, tall where they frame the view */
  {
    float frame = smoothstep(0.30, 0.0, sx) + smoothstep(0.80, 1.0, sx) * 0.85;
    if (y < 0.06 + frame * 0.5) {
      float x = p.x + cx * 0.26;
      float h = ridgeNear(x, frame);
      float d = (y - h) / sqrt(1.0 + pow((ridgeNear(x + e, frame) - h) / e, 2.0));
      col = mix(col, PAL(7), cov(d));
      col = mix(col, PAL(10), lin(d, LW) * 0.42);
    }
  }
  return col;
}

/* A lily pad: a disc with a notch cut to its middle, veins, and its shadow on the water.
   dl is the offset from its centre, rr its radii as they lie on the water; sunk takes its
   colour toward the water's, for the pads that lie under the page's text. */
void drawPad(inout vec3 col, vec2 dl, vec2 rr, float rot, float tone, float a, float sunk) {
  vec2 qs = (dl + vec2(0.0, 0.16 * rr.y)) / (rr * 1.04);
  col = mix(col, PAL(9), (1.0 - smoothstep(0.82, 1.04, length(qs))) * 0.32 * a);
  vec2 qn = dl / rr;
  float len = length(qn);
  float g = length(qn / rr) / max(len, 1e-4);
  float ang = mod(atan(qn.y, qn.x) - rot + PI, TAU) - PI;
  float fw = len * sin(clamp(abs(ang) - 0.20, -1.5, 1.5));
  float d = max(len - 1.0, -fw) / g;
  float cv = cov(d) * a;
  if (cv <= 0.0) return;
  vec3 pc = mix(PAL(14), PAL(15), tone * 0.6);
  pc = mix(pc, PAL(15), 0.30 * smoothstep(-0.9, 1.0, qn.y));
  pc = mix(pc, PAL(16), sunk);
  float vd = abs(sin(ang * 4.5)) * len / (4.5 * g);
  float vein = smoothstep(LW * 1.0 / K, LW * 0.3 / K, vd) * smoothstep(0.10, 0.24, len) * (1.0 - smoothstep(0.80, 0.94, len));
  pc = mix(pc, PAL(10), vein * 0.28);
  col = mix(col, pc, cv);
  col = mix(col, PAL(10), lin(d, LW * 1.1) * (0.72 - 0.6 * sunk) * a);
}

/* A koi from above. w is the point on the water; k holds its place, heading and tail phase;
   kb its length, pattern, how hard it is turning, and alpha. sq is how round things look
   from here (the far water is seen at a low angle). */
void drawKoi(inout vec3 col, vec2 w, vec4 k, vec4 kb, float sq, vec3 wcol) {
  float L = kb.x;
  vec2 dl = w - k.xy;
  dl.y /= sq;
  if (dot(dl, dl) > L * L * 0.42) return;
  float ch = cos(k.z), sh = sin(k.z);
  vec2 q = vec2(dl.x * ch + dl.y * sh, dl.y * ch - dl.x * sh) / L;   // x runs along the fish, nose at +0.42
  /* it swims in a wave that grows toward the tail, and curves into a turn */
  float back = max(0.30 - q.x, 0.0);
  q.y -= (0.14 * sin(q.x * 6.0 + k.w) + kb.z) * back * sqrt(back) * 1.35;
  float ay = abs(q.y);

  /* body: blunt at the nose, drawn out toward the tail */
  float s = (q.x + 0.26) / 0.68;
  float sc = clamp(s, 0.0, 1.0);
  float wb = 0.196 * pow(sc, 0.55) * pow(1.0 - sc, 0.35);
  float dB = max(ay - wb, max(-s, s - 1.0) * 0.68);
  /* tail: a fan that forks */
  float tt = (-0.24 - q.x) / 0.27;
  float wt = mix(0.020, 0.120, pow(clamp(tt, 0.0, 1.0), 0.8));
  float dT = max(ay - wt, max(-tt, tt - (0.62 + 0.38 * clamp(ay / 0.11, 0.0, 1.0))) * 0.27);
  /* pectoral fins, swept back, rowing a little */
  vec2 f = vec2(q.x, ay) - vec2(0.115, 0.088);
  float fa = 0.62 + 0.16 * sin(k.w * 0.5);
  vec2 fd = vec2(-cos(fa), sin(fa));
  float dF = (length(vec2((dot(f, fd) - 0.065) / 0.078, (f.x * fd.y - f.y * fd.x) / 0.034)) - 1.0) * 0.034;
  float dFin = min(dT, dF);

  /* scales in a few flat inks: white with vermilion, gold, vermilion with white, white with ink */
  float n = vnoise(vec2(q.x * 5.5, q.y * 9.0) + kb.y * 31.0);
  vec3 cream = vec3(0.97, 0.94, 0.86);
  float pt = fract(kb.y * 7.13);
  vec3 body;
  if (pt < 0.40) body = mix(cream, PAL(13), smoothstep(0.50, 0.54, n));
  else if (pt < 0.60) body = mix(PAL(11), PAL(12), 0.25 + 0.5 * n);
  else if (pt < 0.80) body = mix(PAL(13), cream, smoothstep(0.60, 0.64, n));
  else body = mix(mix(cream, PAL(9), smoothstep(0.64, 0.68, n)), PAL(13), smoothstep(0.20, 0.24, q.x) * 0.9);
  body *= 1.0 - 0.16 * smoothstep(0.45, 1.0, ay / max(wb, 1e-3));
  float dE = length(vec2(q.x - 0.335, ay - 0.050)) - 0.013;

  float a = kb.w;
  col = mix(col, PAL(9), smoothstep(0.07, 0.0, min(dB, dFin)) * 0.20 * a);
  col = mix(col, mix(mix(cream, body, 0.45), wcol, 0.30), cov(dFin * L) * 0.82 * a);
  col = mix(col, PAL(10), lin(dFin * L, LW) * 0.38 * a);
  col = mix(col, mix(body, wcol, 0.12), cov(dB * L) * a);
  col = mix(col, PAL(9), cov(dE * L) * 0.9 * a);
  col = mix(col, PAL(10), lin(dB * L, LW) * 0.50 * a);
}

void main() {
  K = uRes.y * uView.z;
  LW = 1.3 * uDpr;
  float night = 1.0 - uLight;
  float glowK = mix(1.0, 0.3, uLight);
  vec2 sp = gl_FragCoord.xy / uRes.y;
  vec2 p = vec2(FX, H) + (sp - uView.xy) / uView.z;
  p.y += uCam.y;
  float dep = H - p.y;

  /* The near water is seen more and more from above. The page scrolls across it, so what
     floats there lives in its own space, w, which slides under the frame as the page moves. */
  float pond = smoothstep(0.34, 0.58, dep);
  vec2 w = vec2(p.x - uCam.x * 0.55, p.y - uPond);
  float mv = (vnoise(w * vec2(1.4, 2.5) + vec2(uTime * 0.012, -uTime * 0.009)) + 0.5 * vnoise(w * vec2(3.0, 5.4) + 9.0 - uTime * 0.008)) * 4.5;
  float mw = fwidth(mv);

  /* Water mirrors the land: find where to look, bent by ripples and broken into strips. */
  vec2 q = p;
  float ring = 0.0;
  if (dep > 0.0) {
    vec2 disp = vec2(0.0);
    float lw = 1.5 * LW / K;
    for (int i = 0; i < 8; i++) {
      vec4 r = uRip[i];
      float age = uTime - r.z;
      if (r.w <= 0.0 || age < 0.0 || age > 5.0) continue;
      /* rings lie flat on the water: narrow far away, round close to */
      float rsq = clamp(0.30 + 0.55 * (H - r.y), SQ, 1.0);
      vec2 dl = (p - r.xy) * vec2(1.0, 1.0 / rsq);
      float dist = length(dl);
      float R = 0.015 + age * 0.105;
      float fade = r.w * pow(1.0 - age / 5.0, 2.0);
      float wv = exp(-pow((dist - R) * 16.0, 2.0));
      disp += (dl / max(dist, 1e-4)) * sin((dist - R) * 70.0) * wv * 0.011 * fade;
      for (int k = 0; k < 3; k++) {
        float fk = float(k);
        float Rk = R * (1.0 - 0.30 * fk);
        ring = max(ring, smoothstep(lw * 1.4, lw * 0.4, abs(dist - Rk)) * fade * (1.0 - 0.28 * fk));
      }
    }
    float nearS = smoothstep(0.0, 0.06, dep);
    float strip = (vnoise(vec2(3.0, w.y * 95.0 + uTime * 0.10)) - 0.5) * 0.028 * nearS;
    float wob = sin(dep * 150.0 - uTime * 1.0 + p.x * 5.0) * 0.0022 * nearS * (1.0 + min(dep, 0.6) * 5.0);
    q = vec2(p.x + strip + wob + disp.x, H + dep * 1.12 + disp.y * 0.5);
  }

  vec3 col = landscape(q);
  vec3 wcol = PAL(16);

  if (dep > 0.0) {
    float nearS = smoothstep(0.0, 0.05, dep);
    col = mix(col, wcol, 0.20 + 0.56 * smoothstep(0.0, 0.36, dep));
    /* flat strips where the reflection breaks up */
    float st = vnoise(vec2(p.x * 2.4 + uTime * 0.015, w.y * 110.0 + uTime * 0.05));
    float st2 = vnoise(vec2(p.x * 1.3 - uTime * 0.010 + 40.0, w.y * 64.0));
    col = mix(col, wcol, smoothstep(0.60, 0.66, st) * 0.55 * nearS);
    col = mix(col, mix(wcol, PAL(10), 0.30), smoothstep(0.69, 0.73, st2) * 0.20 * nearS * (1.0 - 0.55 * pond));
    /* still water round the name on the page, so it and its reflection read clearly */
    if (uName.z > 0.0) {
      float foot = min(uName.y, H);
      vec2 hc = vec2(uName.x + uName.z * 0.5, foot + uName.w * 0.05);
      vec2 hd = abs(p - hc) - vec2(uName.z * 0.5 - 0.03, uName.w * 0.95);
      col = mix(col, wcol, 0.62 * (1.0 - smoothstep(-0.03, 0.09, max(hd.x, hd.y))));
    }
    /* the moon's path on the water */
    float mx = uMoon.x - uCam.x * 0.012;
    float gw = 0.025 + dep * 0.30;
    float glit = smoothstep(gw, 0.0, abs(p.x - mx)) * step(0.62, vnoise(vec2(p.x * 26.0, w.y * 230.0 + uTime * 0.5)));
    col = mix(col, PAL(3), glit * nearS * (1.0 - smoothstep(0.16, 0.34, dep)) * 0.50 * mix(1.0, 0.6, uLight));
  }

  /* ---- the near water, from above: koi under the surface, ink marbling on it, pads afloat ---- */
  if (pond > 0.0) {
    for (int i = 0; i < 6; i++) {
      vec4 kb = uKoiB[i];
      if (kb.w <= 0.0) continue;
      vec4 k = uKoi[i];
      float kdep = H - (k.y + uPond);
      kb.w *= smoothstep(0.34, 0.58, kdep);
      if (kb.w <= 0.0) continue;
      drawKoi(col, w, k, kb, clamp(0.30 + 0.55 * kdep, 0.30, 1.0), wcol);
    }
    /* thin marbled lines that drift, like ink floated on water */
    float ml = abs(fract(mv) - 0.5) / max(mw, 0.002);
    col = mix(col, PAL(10), (1.0 - smoothstep(0.5 * LW, 1.3 * LW, ml)) * 0.10 * pond);
  }
  /* The name on the page, mirrored in the water under it. The mirror is the waterline, or
     the name's own foot when it stands out over the water. The lookup is bent by the same
     strips, wobble and rings as the land's reflection, so it breaks up the same way, and it
     thins out with depth. */
  if (dep > 0.0 && uName.z > 0.0) {
    float axis = min(uName.y, H);
    vec2 bend = q - vec2(p.x, H + dep * 1.12);
    float below = axis - p.y;
    vec2 uv = vec2((p.x + bend.x - uName.x) / uName.z, (axis + below * 1.10 + bend.y - uName.y) / uName.w);
    if (below > 0.0 && uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
      vec4 t = texture(uNameTex, uv);
      float gapS = vnoise(vec2(p.x * 2.4 + uTime * 0.015, w.y * 110.0 + uTime * 0.05));
      float k = (0.92 - 0.50 * uv.y) * (1.0 - 0.55 * smoothstep(0.60, 0.66, gapS));
      col = col * (1.0 - t.a * k) + t.rgb * k;
    }
  }
  if (dep > 0.0) col = mix(col, PAL(10), ring * 0.75);

  if (pond > 0.0) {
    /* lily pads, a few to each patch of water; they ease away from the cursor, and the
       lotus on them open toward it */
    const float G = 0.46;
    vec2 gb = floor(w / G - 0.5);
    vec2 pw = vec2(uPtr.x - uCam.x * 0.55, uPtr.y - uPond);
    for (int j = 0; j < 4; j++) {
      vec2 id = gb + vec2(float(j & 1), float(j >> 1));
      float h = h21(id * 0.37 + 5.1);
      if (h < 0.46) continue;
      float h2 = h21(id + 17.3), h3 = h21(id * 1.7 + 3.9), h4 = h21(id * 2.3 + 9.2);
      float r = G * (0.12 + 0.12 * h2);
      vec2 c = (id + 0.5 + (vec2(h3, h4) - 0.5) * 0.52) * G;
      c += 0.010 * vec2(sin(uTime * 0.13 + h2 * 40.0), cos(uTime * 0.11 + h3 * 40.0));
      vec2 dp = c - pw;
      float pdist = length(dp);
      float near = smoothstep(0.26, 0.03, pdist) * uPtr.z;
      c += dp / max(pdist, 1e-4) * 0.045 * near;
      float cdep = H - (c.y + uPond);
      float a = smoothstep(0.34, 0.58, cdep);
      if (uName.z > 0.0) {
        /* none where the name and its reflection lie */
        float foot = min(uName.y, H);
        vec2 nd = abs(vec2(c.x + uCam.x * 0.55, c.y + uPond) - vec2(uName.x + uName.z * 0.5, foot + uName.w * 0.03)) - vec2(uName.z * 0.5, uName.w * 0.98);
        a *= smoothstep(0.0, 0.06, max(nd.x, nd.y) - r);
      }
      if (a <= 0.0) continue;
      vec2 rr = vec2(r, r * clamp(0.30 + 0.55 * cdep, 0.30, 1.0));
      vec2 dl = w - c;
      if (abs(dl.x) > rr.x * 1.25 || abs(dl.y) > rr.y * 1.35) continue;
      drawPad(col, dl, rr, h4 * TAU + 0.12 * sin(uTime * 0.21 + h * 30.0) + near * 0.5, h3, a, 0.42 - 0.2 * near);
      if (h > 0.83) {
        /* a lotus seen from above: two rings of petals round a gold heart */
        float fr = r * 0.52;
        vec2 fq = dl / vec2(fr, fr * rr.y / rr.x);
        float rho = length(fq);
        if (rho < 1.2) {
          float open = mix(0.64, 1.0, near) + 0.04 * sin(uTime * 0.5 + h2 * 20.0);
          float th = atan(fq.y, fq.x) + h2 * 6.0;
          float t1 = abs(fract(th / TAU * 8.0) - 0.5) * 2.0;
          float R1 = open * (1.0 - 0.50 * pow(t1, 1.3));
          float d1 = (rho - R1) * fr * 0.75;
          col = mix(col, mix(PAL(13), PAL(17), smoothstep(0.30, 0.95, rho / max(R1, 1e-3))), cov(d1) * a);
          col = mix(col, mix(PAL(17), vec3(1.0), 0.5), lin(d1, LW) * 0.8 * a);
          float t2 = abs(fract(th / TAU * 6.0 + 0.5) - 0.5) * 2.0;
          float R2 = open * 0.60 * (1.0 - 0.45 * pow(t2, 1.3));
          float d2 = (rho - R2) * fr * 0.75;
          col = mix(col, mix(PAL(17), vec3(1.0), 0.35), cov(d2) * a);
          col = mix(col, mix(PAL(17), vec3(1.0), 0.6), lin(d2, LW) * 0.8 * a);
          col = mix(col, PAL(12), cov((rho - 0.17) * fr) * a);
        }
      }
    }
  }

  /* lily pads and lotus on the far water, far ones first */
  for (int i = 0; i < 12; i++) {
    vec4 pd = uPad[i];
    vec4 pb = uPadB[i];
    if (pd.z <= 0.0) continue;
    float pdep = H - pd.y;
    vec2 c = vec2(pd.x - uCam.x * (0.20 + pdep * 1.3), pd.y);
    vec2 rr = vec2(pd.z, pd.z * (0.30 + 0.55 * pdep));
    vec2 dl = p - c;
    float fs = pb.x * pd.z;
    if (abs(dl.x) > rr.x * 1.5 || dl.y < -rr.y * 1.5 || dl.y > rr.y * 1.2 + fs * 1.4) continue;
    drawPad(col, dl, rr, pd.w, pb.z, pb.w, 0.0);

    /* lotus: a fan of petals that opens as the cursor comes near */
    if (fs > 0.0) {
      vec2 fq = (dl - vec2(0.0, rr.y * 0.10)) / fs;
      float rho = length(fq);
      if (rho < 1.3 && fq.y > -0.4) {
        float spread = mix(0.80, 1.30, pb.y);
        float u = atan(fq.x, fq.y) / spread;
        float open = mix(0.84, 1.0, pb.y);
        /* back row: five petals */
        float t1 = fract(u * 2.5 + 0.5) - 0.5;
        float R1 = (1.0 - 0.52 * pow(abs(2.0 * t1), 0.85)) * (1.0 - 0.20 * abs(u)) * open;
        float f1 = max(rho - R1, abs(u) - 1.0);
        f1 = min(f1, length(fq - vec2(0.0, 0.06)) - 0.26);
        float d1 = f1 * fs * 0.8;
        col = mix(col, mix(PAL(13), PAL(17), smoothstep(0.25, 0.95, rho / max(R1, 1e-3))), cov(d1) * pb.w);
        col = mix(col, mix(PAL(17), vec3(1.0), 0.5), lin(d1, LW) * 0.8 * pb.w);
        /* front row: four shorter ones, set between them */
        float t2 = fract(u * 2.5) - 0.5;
        float R2 = (0.66 - 0.36 * pow(abs(2.0 * t2), 0.85)) * open;
        float f2 = max(rho - R2, abs(u) - 0.8);
        float d2 = f2 * fs * 0.8;
        col = mix(col, mix(PAL(17), vec3(1.0), 0.30 * smoothstep(0.2, 0.7, rho)), cov(d2) * pb.w);
        col = mix(col, mix(PAL(17), vec3(1.0), 0.6), lin(d2, LW) * 0.8 * pb.w);
        col = mix(col, PAL(12), cov((length(fq - vec2(0.0, 0.10)) - 0.12) * fs) * pb.w);
      }
    }
  }

  /* fireflies, and a little light where the cursor is */
  for (int i = 0; i < 12; i++) {
    vec3 f = uFly[i];
    vec2 dl = p - f.xy;
    float d2 = dot(dl, dl);
    col += PAL(12) * (exp(-d2 * 30000.0) * 1.1 + exp(-d2 * 1500.0) * 0.20) * f.z * glowK;
  }
  vec2 pdl = p - uPtr.xy;
  col += PAL(4) * exp(-dot(pdl, pdl) * 50.0) * 0.055 * uPtr.z * glowK;

  /* a pine bough across the top-left corner, close to the eye */
  {
    float nar = smoothstep(1.35, 0.85, uView.w);
    float bs = mix(1.0, 0.5, nar);
    vec2 b = vec2(sp.x, sp.y - 1.0 + uCam.y * 2.2) / bs;
    b.x -= uCam.x * 0.55;
    float sw = 0.014 * sin(uTime * 0.55) + 0.006 * sin(uTime * 1.6 + 1.0);
    b = mat2(cos(sw), -sin(sw), sin(sw), cos(sw)) * b;
    if (b.x < 0.62 && b.y > -0.32) {
      float d = sdSeg(b, vec2(-0.08, -0.050), vec2(0.04, -0.105), 0.032, 0.026);
      d = min(d, sdSeg(b, vec2(0.04, -0.105), vec2(0.12, -0.128), 0.026, 0.021));
      d = min(d, sdSeg(b, vec2(0.12, -0.128), vec2(0.24, -0.108), 0.021, 0.015));
      d = min(d, sdSeg(b, vec2(0.24, -0.108), vec2(0.36, -0.150), 0.015, 0.010));
      d = min(d, sdSeg(b, vec2(0.36, -0.150), vec2(0.46, -0.135), 0.010, 0.005));
      d = min(d, sdSeg(b, vec2(0.24, -0.108), vec2(0.27, -0.170), 0.010, 0.007));
      d = min(d, sdSeg(b, vec2(0.27, -0.170), vec2(0.30, -0.215), 0.007, 0.004));
      d = min(d, sdSeg(b, vec2(0.11, -0.128), vec2(0.16, -0.190), 0.009, 0.004));
      d = min(d, sdCloud(b - vec2(0.110, -0.112), 0.068));
      d = min(d, sdCloud(b - vec2(0.255, -0.098), 0.078));
      d = min(d, sdCloud(b - vec2(0.375, -0.142), 0.064));
      d = min(d, sdCloud(b - vec2(0.470, -0.128), 0.045));
      d = min(d, sdCloud(b - vec2(0.305, -0.222), 0.050));
      d = min(d, sdCloud(b - vec2(0.165, -0.197), 0.042));
      float kb = uRes.y * bs;
      float cvb = clamp(0.5 - d * kb, 0.0, 1.0);
      float lnb = clamp(0.5 + 0.5 * LW - abs(d * kb + 0.5 * LW), 0.0, 1.0);
      col = mix(col, PAL(9), cvb);
      col = mix(col, PAL(10), lnb * 0.62);
    }
  }

  /* print grain: fine speckle and a slow mottle in the ink, then a soft vignette */
  vec2 gp = floor(gl_FragCoord.xy / (uDpr * 1.15));
  float gr = h21(gp * 0.731 + 11.0) - 0.5;
  float mot = vnoise(gl_FragCoord.xy / uDpr * 0.012) - 0.5;
  col *= 1.0 + mot * 0.10;
  col += gr * mix(0.085, 0.060, uLight);
  vec2 vc = gl_FragCoord.xy / uRes - 0.5;
  col *= 1.0 - dot(vc, vc) * mix(0.55, 0.16, uLight);

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
