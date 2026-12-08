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
   centre line plus (t along, s across); the shader opens the band to its width, twists
   it about the tangent so it turns from face-on to edge-on and back, sends a travelling
   wave down its length, and lets the cursor and click ripples push it around. */
export const RIBBON_VS = /* glsl */ `
uniform float uTime;
uniform float uWidth;
uniform vec4 uTwist;     // base, amplitude, frequency along t, speed
uniform vec3 uWave;      // amplitude, frequency along t, speed
uniform float uPhase;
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
varying vec3 vWorld;
varying float vDepth;

void main() {
  float t = aRib.x;
  float s = aRib.y;
  vec3 T = normalize(aTangent);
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
  float w = uWidth * (0.82 + 0.18 * sin(t * 6.0 + uPhase + uTime * 0.25)) * (0.3 + 0.7 * taper);
  vec3 p = position + side * s * w;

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
  vRib = aRib;
  vec4 mv = viewMatrix * world;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

/* Satin shading: wrapped diffuse from a key light, an anisotropic (Kajiya-Kay) highlight
   that runs along the ribbon like light on silk, a bright rim where the band turns
   edge-on, and a hot core down the middle. Output is premultiplied; the alpha written
   decides how additive (dark) or how solid (light) the bands are. */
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
varying vec3 vWorld;
varying float vDepth;

void main() {
  float t = vRib.x;
  float a = abs(vRib.y);
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  float ndv = clamp(dot(N, V), 0.0, 1.0);

  float core = 1.0 - smoothstep(0.0, 1.0, a);
  vec3 base = mix(uEdge, uCore, pow(core, 0.7));
  base *= 0.9 + 0.1 * sin(t * 11.0 - uTime * 0.4);

  vec3 L = normalize(uKey);
  float diff = 0.5 + 0.5 * dot(N, L);
  vec3 Tg = normalize(vT);
  vec3 H = normalize(L + V);
  float th = dot(Tg, H);
  float sinth = sqrt(max(0.0, 1.0 - th * th));
  float spec = pow(sinth, 140.0) * 1.3 + pow(sinth, 16.0) * 0.16;
  float fres = pow(1.0 - ndv, 3.0);

  vec3 col = base * mix(mix(0.16, 0.38, uLight), 1.0, diff);
  col += mix(uHot, uCore, 0.45 * uLight) * spec * (0.3 + 0.7 * core);
  col += mix(uCore, uHot, 0.4) * fres * mix(0.55, 0.22, uLight);
  col *= uGlow;

  float alpha = (1.0 - smoothstep(0.72, 1.0, a)) * uAlpha;
  alpha *= mix(0.84, 1.0, fres);
  alpha *= smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.95, t);
  alpha *= 1.0 - smoothstep(uFog.x, uFog.y, vDepth) * 0.7;

  float over = mix(0.7, 0.97, uLight);
  gl_FragColor = vec4(col * alpha, alpha * over);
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

/* The glass drop: a sphere that wobbles like a liquid (noise displacement) and stretches
   along its velocity. It refracts the ribbons behind it (screen-space, with dispersion:
   red, green and blue bend by different amounts), reflects a soft studio environment by
   Fresnel, and carries two sharp specular highlights and a warm rim. */
export const DROP_VS = /* glsl */ NOISE + `
uniform float uTime;
uniform float uWobble;
uniform vec3 uVel;
varying vec3 vN;
varying vec3 vWorld;

float disp(vec3 n) {
  return snoise(n * 1.1 + vec3(0.0, uTime * 0.3, uTime * 0.2)) * (0.035 + uWobble * 0.12)
       + snoise(n * 2.2 - vec3(uTime * 0.4)) * (0.006 + uWobble * 0.02);
}

void main() {
  vec3 n = normalize(position);
  float d = disp(n);
  vec3 p = n * (1.0 + d);

  vec3 tA = normalize(cross(n, abs(n.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 tB = cross(n, tA);
  float e = 0.02;
  vec3 nA = normalize(n + tA * e);
  vec3 nB = normalize(n + tB * e);
  vec3 pA = nA * (1.0 + disp(nA));
  vec3 pB = nB * (1.0 + disp(nB));
  vec3 nn = normalize(cross(pA - p, pB - p));
  if (dot(nn, n) < 0.0) nn = -nn;

  float sp = length(uVel);
  if (sp > 1e-4) {
    vec3 vd = uVel / sp;
    float k = clamp(sp * 0.07, 0.0, 0.32);
    float along = dot(p, vd);
    p += vd * along * k;
    p -= (p - vd * dot(p, vd)) * k * 0.3;
  }

  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  vN = normalize(mat3(modelMatrix) * nn);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;
export const DROP_FS = /* glsl */ `
uniform sampler2D uScene;
uniform vec2 uRes;
uniform vec2 uRadius;   // projected radius in uv units (x, y)
uniform float uLight;
uniform float uTime;
uniform vec3 uBg;
varying vec3 vN;
varying vec3 vWorld;

void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vWorld);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 Nv = normalize((viewMatrix * vec4(N, 0.0)).xyz);

  /* A magnifying lens: sample closer to the centre, more so toward the rim. */
  float bend = 0.5 + 0.35 * pow(1.0 - ndv, 1.5);
  vec2 off = -Nv.xy * uRadius * bend;
  vec3 refr;
  refr.r = texture2D(uScene, uv + off * 0.90).r;
  refr.g = texture2D(uScene, uv + off * 1.00).g;
  refr.b = texture2D(uScene, uv + off * 1.12).b;

  vec3 col = refr * mix(vec3(1.0, 0.95, 0.9), vec3(1.0, 0.985, 0.97), uLight);

  vec3 R = reflect(-V, N);
  float sky = smoothstep(-0.3, 0.9, R.y);
  /* Dark studio: a warm key softbox up-left, a dim floor bounce, black in between. */
  float box = smoothstep(0.72, 0.92, dot(R, normalize(vec3(-0.45, 0.6, 0.65))));
  vec3 envDark = vec3(0.02, 0.012, 0.01) + vec3(1.0, 0.78, 0.55) * box * 1.4 + vec3(0.5, 0.16, 0.06) * smoothstep(0.2, -0.8, R.y) * 0.35;
  vec3 envLight = mix(uBg * 0.78, vec3(1.0), sky);
  vec3 env = mix(envDark, envLight, uLight);
  float F = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
  col = mix(col, env, F * 0.9);
  /* the bright hairline at the edge that makes glass read as glass */
  col += vec3(1.0, 0.97, 0.93) * smoothstep(0.22, 0.02, ndv) * mix(0.45, 0.3, uLight);

  vec3 L1 = normalize(vec3(-0.45, 0.75, 0.55));
  vec3 L2 = normalize(vec3(0.65, -0.35, 0.65));
  float s1 = pow(max(dot(R, L1), 0.0), 220.0) * 4.0;
  float s1b = pow(max(dot(R, L1), 0.0), 24.0) * 0.18;
  float s2 = pow(max(dot(R, L2), 0.0), 70.0) * 0.9;
  col += vec3(1.0, 0.97, 0.92) * (s1 + s1b) + vec3(1.0, 0.62, 0.32) * s2;

  float rim = pow(1.0 - ndv, 3.0);
  col += vec3(1.0, 0.55, 0.22) * rim * mix(0.55, 0.18, uLight);
  col = mix(col, col * 0.72, pow(1.0 - ndv, 2.5) * uLight * 0.6);

  gl_FragColor = vec4(col, 1.0);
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
