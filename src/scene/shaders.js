/* GLSL for the ribbon scene. Written GLSL 1 style; three.js upgrades it to GLSL 3 for WebGL 2. */

/* 3D simplex noise (Ashima Arts / Stefan Gustavson, MIT). */
export const NOISE = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

/* Ribbons: flat bands swept along a 3D curve. Each vertex carries its point on the
   centre line plus (t along, s across). The centre line drifts through a slow vector
   field, so whole sweeps of each ribbon bend and travel down its length the way a
   screensaver's ribbons do. The shader then opens the band to its width, twists it about
   the tangent so it turns from face-on to edge-on, and lets the cursor and click ripples
   push it around. */
export const RIBBON_VS = /* glsl */ NOISE + `
uniform float uTime;
uniform float uWidth;
uniform vec4 uTwist;     // base, amplitude, frequency along t, speed
uniform vec3 uWave;      // amplitude, frequency along t, speed
uniform float uPhase;
uniform vec4 uFlow;      // amplitude, seed, ribbon length, depth amplitude
uniform vec3 uMouse;     // cursor on the z = 0 plane, in world units
uniform vec2 uMouseVel;
uniform float uMouseAmt;
uniform float uMouseR;
uniform vec4 uRipples[4]; // xy origin, z start time, w strength
attribute vec3 aTangent;
attribute vec2 aRib;     // x: t along 0..1, y: s across -1..1
varying vec2 vRib;
varying vec3 vN;
varying vec3 vT;
varying vec3 vSide;
varying vec3 vWorld;
varying float vDepth;

vec3 flow(float t) {
  float u = t * 1.5 - uTime * 0.022 + uFlow.y;
  float w = uTime * 0.026 + uFlow.y * 0.5;
  return vec3(
    snoise(vec3(u, w, 0.0)) * uFlow.x,
    snoise(vec3(u + 17.0, w, 3.0)) * uFlow.x,
    snoise(vec3(u + 31.0, w, 6.0)) * uFlow.w
  );
}

void main() {
  float t = aRib.x;
  float s = aRib.y;

  /* Drift the centre line, and turn the tangent with it so the band follows the new path. */
  vec3 f0 = flow(t);
  vec3 f1 = flow(t + 0.004);
  vec3 centre = position + f0;
  vec3 T = normalize(normalize(aTangent) * uFlow.z + (f1 - f0) / 0.004);

  vec3 side0 = cross(T, vec3(0.0, 0.0, 1.0));
  float sl = length(side0);
  side0 = sl > 1e-4 ? side0 / sl : vec3(1.0, 0.0, 0.0);
  vec3 up0 = normalize(cross(side0, T));

  float tw = uTwist.x
    + uTwist.y * sin(t * uTwist.z + uTime * uTwist.w + uPhase)
    + uTwist.y * 0.35 * sin(t * uTwist.z * 2.3 - uTime * uTwist.w * 1.6 + uPhase * 1.7);
  vec3 side = cos(tw) * side0 + sin(tw) * up0;
  vec3 nrm = -sin(tw) * side0 + cos(tw) * up0;

  float taper = smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.88, t);
  float w = uWidth * (0.85 + 0.15 * sin(t * 6.0 + uPhase + uTime * 0.12)) * (0.3 + 0.7 * taper);
  vec3 p = centre + side * s * w;

  float wave = sin(t * uWave.y - uTime * uWave.z + uPhase);
  p += up0 * wave * uWave.x;
  p += side0 * cos(t * uWave.y * 0.55 - uTime * uWave.z * 0.7 + uPhase * 2.0) * uWave.x * 0.6;

  vec2 dm = p.xy - uMouse.xy;
  float infl = exp(-dot(dm, dm) / (uMouseR * uMouseR)) * uMouseAmt;
  p.z += infl * 0.9;
  p.xy += dm * infl * 0.16 + uMouseVel * infl * 0.45;

  for (int i = 0; i < 4; i++) {
    vec4 rp = uRipples[i];
    float age = uTime - rp.z;
    if (rp.w <= 0.0 || age < 0.0 || age > 3.5) continue;
    float dist = length(p.xy - rp.xy);
    float front = age * 5.0;
    float band = exp(-pow((dist - front) * 1.3, 2.0));
    p.z += sin((dist - front) * 4.0) * band * rp.w * exp(-age * 1.1) * 0.75;
  }

  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  vN = normalize(mat3(modelMatrix) * nrm);
  vT = normalize(mat3(modelMatrix) * T);
  vSide = normalize(mat3(modelMatrix) * side);
  vRib = aRib;
  vec4 mv = viewMatrix * world;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

/* Glass shading. Each strip is a sheet of tinted glass a little thicker down the middle
   than at its edges, so the normal rolls toward the edges like a lens in cross-section.
   The tint deepens where the sheet turns away (a longer path through the glass), a studio
   environment reflects by Fresnel, sharp highlights and streaks sit on the surface, and
   the polished edges carry a bright line with a faint spectral fringe. In the dark the
   glass holds light of its own. On the cream page each ribbon draws twice: a MULTIPLY
   pass filters whatever lies behind it through the glass's colour (so stacked ribbons
   deepen, like real tinted glass), then the normal pass adds the surface light on top.
   The normal pass is premultiplied: alpha is how much of what lies behind it blocks. */
export const RIBBON_FS = /* glsl */ `
uniform vec3 uEdge;
uniform vec3 uCore;
uniform vec3 uHot;
uniform float uAlpha;
uniform float uGlow;
uniform float uLight;
uniform float uTime;
uniform vec3 uKey;
uniform vec2 uFog;
varying vec2 vRib;
varying vec3 vN;
varying vec3 vT;
varying vec3 vSide;
varying vec3 vWorld;
varying float vDepth;

vec3 studio(vec3 R) {
  float box = smoothstep(0.62, 0.93, dot(R, normalize(vec3(-0.45, 0.62, 0.64))));
  float strip = smoothstep(0.93, 0.985, dot(R, normalize(vec3(0.78, 0.05, 0.62))));
  float sky = smoothstep(-0.25, 0.85, R.y);
  vec3 dark = vec3(0.01, 0.007, 0.008)
    + vec3(1.0, 0.84, 0.66) * box * 0.55
    + vec3(0.85, 0.92, 1.0) * strip * 0.45
    + vec3(0.45, 0.12, 0.04) * smoothstep(0.1, -0.8, R.y) * 0.22;
  vec3 lite = mix(vec3(0.84, 0.79, 0.74), vec3(1.0, 0.99, 0.97), sky) + vec3(0.22) * box + vec3(0.3) * strip;
  return mix(dark, lite, uLight);
}

void main() {
  float t = vRib.x;
  float s = vRib.y;
  float a = abs(s);
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 N = normalize(vN);
  vec3 Sd = normalize(vSide);
  /* A thin two-sided sheet: always shade the side facing the viewer. */
  if (dot(N, V) < 0.0) N = -N;
  float ndv = clamp(dot(N, V), 0.0, 1.0);

  vec3 Nb = normalize(N + Sd * s * 0.85);
  float ndb = clamp(dot(Nb, V), 0.0, 1.0);
  vec3 R = reflect(-V, Nb);
  float F = 0.04 + 0.96 * pow(1.0 - ndb, 5.0);

  /* Body */
  float core = 1.0 - smoothstep(0.0, 1.0, a);
  vec3 tint = mix(uEdge, uCore, pow(core, 0.8));
  float thick = pow(1.0 - ndv, 1.5);
  float body = mix(0.2, 0.58, thick);
  vec3 held = tint * mix(0.34, 0.7, core) * (0.8 + 0.5 * thick);
  vec3 col = held * (1.0 - uLight);

  /* Surface light */
  vec3 L = normalize(uKey);
  vec3 H = normalize(L + V);
  float nh = max(dot(Nb, H), 0.0);
  float sp = pow(nh, 300.0) * mix(2.2, 1.6, uLight) + pow(nh, 40.0) * mix(0.1, 0.03, uLight);
  vec3 H2 = normalize(normalize(vec3(-0.7, -0.25, 0.7)) + V);
  float sp2 = pow(max(dot(Nb, H2), 0.0), 140.0) * 0.6;
  vec3 Tg = normalize(vT);
  float th = dot(Tg, H);
  float streak = pow(sqrt(max(0.0, 1.0 - th * th)), 1600.0) * mix(0.45, 0.3, uLight) * (0.4 + 0.6 * core);

  /* Edges: a bright line just inside the lip, and a deeper, denser lip itself. */
  float line = smoothstep(0.8, 0.9, a) * (1.0 - smoothstep(0.9, 0.96, a));
  float lip = smoothstep(0.93, 0.995, a);

  /* Coverage: crisp, antialiased edges, soft ends, and a little fog in depth. */
  float aa = fwidth(a) * 1.5;
  float cover = 1.0 - smoothstep(1.0 - aa - 0.005, 1.0, a);
  cover *= smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.95, t);
  cover *= 1.0 - smoothstep(uFog.x, uFog.y, vDepth) * 0.7;
  cover *= uAlpha;

#ifdef MULTIPLY
  /* Light through tinted glass: deeper where the path is longer, darkest at the lip. */
  vec3 pass = pow(max(tint, vec3(1e-4)), vec3(1.0 + 0.5 * thick));
  pass = mix(pass, uEdge * 0.7, lip * 0.75);
  float k = cover * uLight;
  gl_FragColor = vec4(mix(vec3(1.0), pass, k), 1.0);
#else
  col += studio(R) * F * mix(0.85, 0.3, uLight);
  col += vec3(1.0, 0.97, 0.93) * (sp + streak) + mix(uHot, vec3(1.0), 0.5) * sp2;
  vec3 fringe = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + a * 1.3 + t * 2.4 + ndv * 0.8));
  col += mix(uHot, vec3(1.0), 0.4) * line * mix(0.5, 0.36, uLight);
  col += fringe * (line * 0.07 + F * 0.05);
  col += uCore * 0.5 * lip * (1.0 - uLight);
  col *= uGlow;

  float alpha = mix(body + F * 0.3 + line * 0.18 + lip * 0.2, F * 0.25, uLight);
  alpha = min(alpha, 1.0);
  gl_FragColor = vec4(col * cover, alpha * cover * 0.72);
#endif
}
`;

/* Dust: embers drifting upward through the ribbons, for depth and parallax. */
export const DUST_VS = /* glsl */ `
uniform float uTime;
uniform float uSize;
uniform vec3 uBox;
attribute vec4 aSeed;
varying float vA;
void main() {
  vec3 p = position;
  float speed = 0.06 + 0.12 * aSeed.x;
  p.y = mod(p.y + uBox.y + uTime * speed, 2.0 * uBox.y) - uBox.y;
  p.x += sin(uTime * (0.2 + 0.3 * aSeed.y) + aSeed.z * 6.2831) * 0.25;
  p.z += cos(uTime * (0.15 + 0.2 * aSeed.w) + aSeed.x * 6.2831) * 0.2;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uSize * (0.35 + aSeed.z) / max(0.5, -mv.z);
  vA = 0.45 + 0.55 * (0.5 + 0.5 * sin(uTime * (0.8 + 2.0 * aSeed.w) + aSeed.y * 40.0));
  float edgeFade = smoothstep(uBox.y, uBox.y * 0.7, abs(p.y));
  vA *= edgeFade;
  gl_Position = projectionMatrix * mv;
}
`;
export const DUST_FS = /* glsl */ `
uniform vec3 uColor;
uniform float uLight;
varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.0, d);
  a *= a;
  float alpha = a * vA * mix(0.85, 0.42, uLight);
  gl_FragColor = vec4(uColor * alpha * mix(2.2, 0.9, uLight), alpha * uLight);
}
`;

/* Last pass: a little lens dispersion toward the corners, a soft shoulder so white-hot
   cores roll off instead of clipping, a vignette in the dark, then linear to sRGB and
   film grain in display space. */
export const FinishShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uLight: { value: 1 },
    uRes: { value: null }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uLight;
    uniform vec2 uRes;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 toSRGB(vec3 c) {
      c = max(c, 0.0);
      return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
    }
    void main() {
      vec2 c = vUv - 0.5;
      float r2 = dot(c, c);
      vec2 off = c * r2 * 0.008 * (1.0 - uLight);
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + off).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - off).b;
      vec3 sh = col / (1.0 + max(col - 0.75, 0.0) * 0.9);
      col = mix(sh, col, uLight);
      col *= mix(1.0 - r2 * 0.85, 1.0, uLight);
      col = toSRGB(col);
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      float g = hash(vUv * uRes + fract(uTime * 7.31) * 113.0) - 0.5;
      col += g * mix(0.035 * smoothstep(0.0, 0.35, lum), 0.018, uLight);
      gl_FragColor = vec4(col, 1.0);
    }
  `
};

/* ---------------------------------------------------------------------------
   The glass name. A box is drawn around the word and each pixel ray-marches a
   signed distance field inside it: the 2D field of the letters (sdf.js),
   inflated into rounded glass tubes. Letters can lift, swell, spin and wobble
   on their own, the glass bulges toward the cursor, and what lies behind is
   refracted through it from a copy of the ribbon render, with a little
   dispersion. Object space is in field pixels.
   --------------------------------------------------------------------------- */
export const WORD_VS = /* glsl */ `
varying vec3 vObj;
void main() {
  vObj = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const WORD_FS = /* glsl */ `
uniform sampler2D uSDF;
uniform sampler2D uScene;
uniform vec2 uTex;        // field size (px)
uniform vec3 uBox;        // half extents of the marching box (px)
uniform vec3 uCam;        // camera position in object space
uniform mat3 uRot;        // object to world rotation
uniform vec2 uRes;        // render target size (device px)
uniform float uPx;        // object px per device pixel
uniform float uTime;
uniform float uLight;
uniform vec2 uShape;      // half thickness, edge rounding
uniform vec4 uLet[5];     // per letter: lift y, lift z, swell, spin
uniform vec3 uLetC[5];    // per letter: centre x, centre y, x of the gap after it
uniform vec4 uBulge;      // cursor x, y, amount, radius
uniform vec4 uWob;        // tap x, tap time, amplitude
uniform vec2 uRefr;       // refraction strength (uv, per axis)
uniform float uAlpha;
varying vec3 vObj;

float field(vec2 q) {
  return texture2D(uSDF, vec2(q.x / uTex.x + 0.5, 0.5 - q.y / uTex.y)).r;
}

float map(vec3 p) {
  /* each letter's own motion, blended across the gaps between letters */
  vec4 L = vec4(0.0);
  vec2 C = vec2(0.0);
  float a = 1.0;
  for (int i = 0; i < 5; i++) {
    float b = i < 4 ? smoothstep(uLetC[i].z - 14.0, uLetC[i].z + 14.0, p.x) : 0.0;
    float w = a - b;
    a = b;
    L += w * uLet[i];
    C += w * uLetC[i].xy;
  }
  vec3 q = p - vec3(0.0, L.x, L.y);
  vec2 r = q.xy - C;
  float cs = cos(L.w), sn = sin(L.w);
  q.xy = C + vec2(cs * r.x + sn * r.y, cs * r.y - sn * r.x);
  /* a tap sends a liquid wave along the word */
  if (uWob.z > 0.001) {
    float age = max(0.0, uTime - uWob.y);
    float wa = uWob.z * exp(-age * 2.2) * exp(-abs(p.x - uWob.x) / 420.0);
    q.y += wa * 10.0 * sin(p.x * 0.032 - age * 12.0);
    q.x += wa * 4.0 * sin(p.y * 0.05 + age * 10.0);
  }
  float d = field(q.xy) - L.z;
  /* the glass swells toward the cursor */
  vec2 m = p.xy - uBulge.xy;
  d -= uBulge.z * exp(-dot(m, m) / (uBulge.w * uBulge.w));
  /* inflate: a rounded extrusion, fully round where strokes are thin */
  vec2 e = vec2(d + uShape.y, abs(q.z) - (uShape.x - uShape.y));
  return min(max(e.x, e.y), 0.0) + length(max(e, 0.0)) - uShape.y;
}

vec3 normalAt(vec3 p) {
  const vec2 k = vec2(1.0, -1.0);
  const float h = 1.2;
  return normalize(k.xyy * map(p + k.xyy * h) + k.yyx * map(p + k.yyx * h) + k.yxy * map(p + k.yxy * h) + k.xxx * map(p + k.xxx * h));
}

/* A studio for the glass to reflect: a softbox up and to the left, a warm strip
   to the right, and in light mode a darker floor so lower edges read. */
vec3 env(vec3 R) {
  float box = smoothstep(0.72, 0.92, dot(R, normalize(vec3(-0.45, 0.6, 0.65))));
  float strip = smoothstep(0.9, 0.98, dot(R, normalize(vec3(0.78, 0.12, 0.6))));
  vec3 dark = vec3(0.012, 0.009, 0.008) + box * vec3(1.0, 0.95, 0.88) * 0.85 + strip * vec3(1.0, 0.5, 0.2) * 0.45;
  vec3 light = mix(vec3(0.3, 0.26, 0.23), vec3(0.95, 0.925, 0.89), smoothstep(-0.35, 0.55, R.y)) + box * 0.4;
  return mix(dark, light, uLight);
}

void main() {
  vec3 ro = uCam;
  vec3 rd = normalize(vObj - uCam);
  vec3 inv = sign(rd + 1e-9) / max(abs(rd), vec3(1e-6));
  vec3 t0 = (-uBox - ro) * inv, t1 = (uBox - ro) * inv;
  vec3 tn = min(t0, t1), tf = max(t0, t1);
  float tN = max(max(tn.x, tn.y), tn.z);
  float tF = min(min(tf.x, tf.y), tf.z);
  float t = max(tN, 0.0);
  float best = 1e9, tb = t;
  bool hit = false;
  for (int i = 0; i < 96; i++) {
    float d = map(ro + rd * t);
    if (d < best) { best = d; tb = t; }
    if (d < 0.2 * uPx) { hit = true; break; }
    t += max(d * 0.7, 0.5 * uPx);
    if (t > tF) break;
  }
  float cover = (hit ? 1.0 : 1.0 - smoothstep(0.0, 1.25 * uPx, best)) * uAlpha;
  /* light mode: a soft drop shadow on a plane just behind, seen around the glass and through it */
  float shade = 0.0;
  if (uLight > 0.01) {
    float zb = -uShape.x - 30.0;
    vec2 g = (ro + rd * ((zb - ro.z) / rd.z)).xy;
    shade = (1.0 - smoothstep(-8.0, 22.0, field(g + vec2(-8.0, 20.0)))) * 0.11 * uLight * uAlpha;
  }
  if (cover + shade < 0.004) discard;

  vec3 p = ro + rd * tb;
  vec3 N = normalize(uRot * normalAt(p));
  vec3 V = normalize(uRot * -rd);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  vec3 Nv = normalize((viewMatrix * vec4(N, 0.0)).xyz);
  float thick = 1.0 - ndv;
  float F = 0.04 + 0.96 * pow(thick, 5.0);
  float rim = smoothstep(0.3, 0.02, ndv);

  /* what lies behind, bent through the glass, the channels split a little */
  vec2 suv = gl_FragCoord.xy / uRes;
  vec2 off = -Nv.xy * uRefr * (0.35 + 0.65 * thick);
  vec3 col;
  col.r = texture2D(uScene, suv + off * 0.9).r;
  col.g = texture2D(uScene, suv + off).g;
  col.b = texture2D(uScene, suv + off * 1.14).b;
  col *= mix(vec3(1.0), mix(vec3(1.0, 0.9, 0.82), vec3(0.93, 0.89, 0.85), uLight), thick);
  col *= 1.0 - shade * 0.8;
  /* a breath of held light, so the body reads against black */
  col += vec3(1.0, 0.72, 0.5) * 0.018 * (0.35 + thick) * (1.0 - uLight);

  vec3 R = reflect(-V, N);
  col = mix(col, env(R), F * mix(0.9, 0.6, uLight));

  vec3 L1 = normalize(vec3(-0.45, 0.75, 0.55)), L2 = normalize(vec3(0.65, -0.35, 0.65));
  float n1 = max(dot(N, normalize(L1 + V)), 0.0);
  float n2 = max(dot(N, normalize(L2 + V)), 0.0);
  col += vec3(1.0, 0.98, 0.95) * (pow(n1, 220.0) * 1.7 + pow(n1, 24.0) * mix(0.08, 0.05, uLight));
  col += vec3(1.0, 0.62, 0.36) * pow(n2, 70.0) * mix(0.55, 0.3, uLight);

  /* the edge: a lit hairline on dark, a shaded one on light */
  col += vec3(1.0, 0.86, 0.74) * rim * 0.5 * (1.0 - uLight);
  col = mix(col, col * 0.5, rim * 0.75 * uLight);
  /* light gathering inside the lower edge */
  float cau = pow(clamp(-Nv.y, 0.0, 1.0), 2.0) * smoothstep(0.9, 0.4, ndv);
  col += vec3(1.0, 0.6, 0.28) * cau * mix(0.32, 0.14, uLight);

  gl_FragColor = vec4(col * cover, cover + shade * (1.0 - cover));
}
`;
