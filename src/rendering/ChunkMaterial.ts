import * as THREE from 'three';
import { POS_SCALE, Y_BIAS } from './Mesher';
import { ATMO_GLSL, atmoUniforms, type AtmoUniforms } from './Atmosphere';

export interface WorldUniforms extends AtmoUniforms {
  uAtlas: { value: THREE.Texture | null };
  uAtlasGrid: { value: THREE.Vector2 };
  uTexel: { value: number };
  uDay: { value: number };
  uSkyColor: { value: THREE.Color };
  uSkyTop: { value: THREE.Color };
  uFogColor: { value: THREE.Color };
  uFogNear: { value: number };
  uFogFar: { value: number };
  uTime: { value: number };
  uBrightness: { value: number };
  uAmbient: { value: number };
  uVision: { value: number };
  uShadowMap: { value: THREE.Texture | null };
  uShadowMatrix: { value: THREE.Matrix4 };
  uShadowOn: { value: number };
  uShadowTexel: { value: number };
  uShadowBias: { value: THREE.Vector2 };
  uSunDir: { value: THREE.Vector3 };
  uFlash: { value: number };
  uRain: { value: number };
  uWind: { value: number };
  uCloudMap: { value: THREE.Texture | null };
  uCloudShift: { value: number };
  uCloudShadow: { value: number };
  uWorldOrigin: { value: THREE.Vector2 };
  uUnderwater: { value: number };
  uSceneColor: { value: THREE.Texture | null };
  uSceneDepth: { value: THREE.Texture | null };
  uResolution: { value: THREE.Vector2 };
  uCamNear: { value: number };
  uCamFar: { value: number };
  uProj: { value: THREE.Matrix4 };
  uLodScale: { value: number };
  uEmitBoost: { value: number };
  uDynLights: { value: THREE.Vector4[] };
  uLightVol: { value: THREE.Data3DTexture | null };
  uSkyVol: { value: THREE.Data3DTexture | null };
  uVolMin: { value: THREE.Vector3 };
  uVolOn: { value: number };
}

export function createWorldUniforms(): WorldUniforms {
  return {
    ...atmoUniforms(),
    uAtlas: { value: null }, uAtlasGrid: { value: new THREE.Vector2(32, 8) }, uTexel: { value: 0.5 / 16 },
    uDay: { value: 1 }, uSkyColor: { value: new THREE.Color(1, 1, 1) }, uSkyTop: { value: new THREE.Color(0.4, 0.6, 1) }, uFogColor: { value: new THREE.Color(0.7, 0.8, 1) },
    uFogNear: { value: 60 }, uFogFar: { value: 96 }, uTime: { value: 0 }, uBrightness: { value: 0.5 }, uAmbient: { value: 0 }, uVision: { value: 0 },
    uShadowMap: { value: null }, uShadowMatrix: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 }, uShadowTexel: { value: 1 / 2048 }, uShadowBias: { value: new THREE.Vector2(0.05, 0.0002) },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uFlash: { value: 0 }, uRain: { value: 0 }, uWind: { value: 0 },
    uCloudMap: { value: null }, uCloudShift: { value: 0 }, uCloudShadow: { value: 0 }, uWorldOrigin: { value: new THREE.Vector2() }, uUnderwater: { value: 0 },
    uSceneColor: { value: null }, uSceneDepth: { value: null }, uResolution: { value: new THREE.Vector2(1, 1) },
    uCamNear: { value: 0.08 }, uCamFar: { value: 1000 }, uProj: { value: new THREE.Matrix4() }, uLodScale: { value: 1 }, uEmitBoost: { value: 1 }, uLightVol: { value: null }, uSkyVol: { value: null }, uVolMin: { value: new THREE.Vector3() }, uVolOn: { value: 0 }, uDynLights: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
  };
}

export interface ChunkFx {
  shadowTaps: 0 | 4 | 8 | 12;
  cloudShadows: boolean;
  wet: boolean;
  caustics: boolean;
  leafLight: boolean;
  glow: boolean;
  water: 0 | 1 | 2;
  reflect: 0 | 1 | 2;
  colorLight?: boolean;
}

export const FX_LOW: ChunkFx = { shadowTaps: 0, cloudShadows: false, wet: false, caustics: false, leafLight: false, glow: false, water: 0, reflect: 0 };

const COMMON = /* glsl */ `
float bitf(float f, float b) { return mod(floor(f / b + 0.001), 2.0); }
`;

const VERT = /* glsl */ `
attribute vec4 aUV;
attribute vec4 aLight;
attribute vec4 aTint;
uniform float uTime;
uniform float uWind;
uniform mat4 uShadowMatrix;
varying vec4 vUV;
varying vec4 vLight;
varying vec4 vTint;
varying float vFogDepth;
varying vec3 vWorld;
${COMMON}
vec3 animate(vec3 world, float flags, vec2 tuv) {
  float wv = (sin(world.x * 1.3 + uTime * 1.7) + cos(world.z * 1.1 + uTime * 1.3)) * 0.03 - 0.06;
  if (bitf(flags, 2.0) > 0.5) world.y += wv;
  else if (bitf(flags, 64.0) > 0.5) { float fy = fract(world.y + 0.002); if (fy > 0.014 && fy < 0.996) world.y += wv * clamp(fy * 4.0, 0.0, 1.0); }
  float sway = 0.7 + uWind;
  if (bitf(flags, 4.0) > 0.5) {
    float w = clamp(1.0 - tuv.y, 0.0, 1.0);
    world.x += sin(uTime * 1.6 + world.x * 0.7 + world.z * 0.4) * 0.05 * w * sway;
    world.z += cos(uTime * 1.3 + world.z * 0.6) * 0.04 * w * sway;
  }
  if (bitf(flags, 16.0) > 0.5) {
    float ph = uTime * 1.3 + world.x * 0.55 + world.y * 0.35 + world.z * 0.45;
    world.x += sin(ph) * 0.018 * sway;
    world.z += cos(ph * 1.27) * 0.018 * sway;
    world.y += sin(ph * 0.83) * 0.008 * sway;
  }
  return world;
}
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  float flags = floor(aTint.a * 255.0 + 0.5);
  vec2 tuv = aUV.xy / ${POS_SCALE.toFixed(1)};
  world.xyz = animate(world.xyz, flags, tuv);
  vUV = vec4(tuv, aUV.zw);
  vLight = aLight;
  vTint = aTint;
  vWorld = world.xyz;
  vec4 mv = viewMatrix * world;
  vFogDepth = length(mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;

const FRAG = /* glsl */ `
${ATMO_GLSL}
uniform float uAtmoOn;
uniform sampler2D uAtlas;
uniform vec2 uAtlasGrid;
uniform float uTexel;
uniform float uDay;
uniform vec3 uSkyColor;
uniform vec3 uSkyTop;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uAlphaTest;
uniform float uOpacity;
uniform float uBrightness;
uniform float uAmbient;
uniform float uVision;
uniform sampler2DShadow uShadowMap;
uniform float uShadowOn;
uniform float uShadowTexel;
uniform vec2 uShadowBias;
uniform mat4 uShadowMatrix;
uniform vec3 uSunDir;
uniform float uFlash;
uniform float uTime;
uniform float uRain;
uniform sampler2D uCloudMap;
uniform float uCloudShift;
uniform float uCloudShadow;
uniform vec2 uWorldOrigin;
uniform float uUnderwater;
uniform sampler2D uSceneColor;
uniform sampler2D uSceneDepth;
uniform vec2 uResolution;
uniform float uCamNear;
uniform float uCamFar;
uniform mat4 uProj;
uniform float uLodScale;
uniform float uEmitBoost;
uniform vec4 uDynLights[4];
#ifdef COLOR_LIGHT
precision highp sampler3D;
uniform sampler3D uLightVol;
uniform sampler3D uSkyVol;
uniform vec3 uVolMin;
uniform float uVolOn;
#endif
varying vec4 vUV;
varying vec4 vLight;
varying vec4 vTint;
varying float vFogDepth;
varying vec3 vWorld;
${COMMON}

vec4 tileSample(float tile, vec2 f, vec2 gx, vec2 gy) {
  tile = floor(tile + 0.5);
  float col = mod(tile, uAtlasGrid.x);
  float row = floor(tile / uAtlasGrid.x + 0.0001);
  vec2 uv = (vec2(col, row) + clamp(f, vec2(uTexel), vec2(1.0 - uTexel))) / uAtlasGrid;
  return textureGrad(uAtlas, uv, gx, gy);
}

float curve(float l) {
  float c = exp2((l - 1.0) * 4.828921423310435);
  return mix(c, l, uBrightness * 0.55);
}

float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

#if SHADOW_TAPS > 0
float shadowFactor(vec3 n, bool foliage) {
  float nl = foliage ? 1.0 : dot(n, uSunDir);
  if (nl <= 0.0) return 0.0;
  vec3 off = foliage ? uSunDir * uShadowBias.x * 1.5 : n * uShadowBias.x * (1.0 + 1.5 * (1.0 - nl));
  vec4 s4 = uShadowMatrix * vec4(vWorld + off, 1.0);
  vec3 sc = s4.xyz / s4.w * 0.5 + 0.5;
  if (sc.x <= 0.0 || sc.x >= 1.0 || sc.y <= 0.0 || sc.y >= 1.0 || sc.z >= 1.0) return 1.0;
  float z = sc.z - uShadowBias.y;
  float t = uShadowTexel;
  float s = 0.0;
#if SHADOW_TAPS <= 4
  s += texture(uShadowMap, vec3(sc.xy + vec2(-0.5, -0.5) * t, z));
  s += texture(uShadowMap, vec3(sc.xy + vec2(0.5, -0.5) * t, z));
  s += texture(uShadowMap, vec3(sc.xy + vec2(-0.5, 0.5) * t, z));
  s += texture(uShadowMap, vec3(sc.xy + vec2(0.5, 0.5) * t, z));
  s *= 0.25;
#elif SHADOW_TAPS <= 8
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture(uShadowMap, vec3(sc.xy + vec2(float(x), float(y)) * t, z));
  s /= 9.0;
#else
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) s += texture(uShadowMap, vec3(sc.xy + (vec2(float(x), float(y)) - 1.5) * t, z));
  s /= 16.0;
#endif
  float r = length(sc.xy - 0.5) * 2.0;
  return mix(s, 1.0, smoothstep(0.82, 0.98, r));
}
#endif

#ifdef CAUSTICS
float caustic(vec2 p, float t) {
  vec2 q = p * 0.7;
  float c = 0.0;
  for (int i = 0; i < 3; i++) {
    q = vec2(q.x + sin(q.y * 1.3 + t * 0.7), q.y + cos(q.x * 1.1 - t * 0.6));
    c += abs(sin(q.x + q.y));
  }
  return pow(1.0 - c / 3.0, 3.0) * 1.8;
}
#endif

#ifdef IS_TRANS
float linZ(float d) { float z = d * 2.0 - 1.0; return 2.0 * uCamNear * uCamFar / (uCamFar + uCamNear - z * (uCamFar - uCamNear)); }
vec3 waterNormal(vec2 p, float t) {
  vec2 g = vec2(0.0);
  vec2 d1 = vec2(0.8, 0.6), d2 = vec2(-0.5, 0.86), d3 = vec2(0.95, -0.3), d4 = vec2(-0.2, -0.98);
  g += cos(dot(p, d1) * 1.2 + t * 1.4) * d1 * 0.05;
  g += cos(dot(p, d2) * 2.3 + t * 1.9) * d2 * 0.045;
  g += cos(dot(p, d3) * 4.1 + t * 2.7) * d3 * 0.04;
  g += cos(dot(p, d4) * 6.7 + t * 3.3) * d4 * 0.035;
  if (uRain > 0.01) {
    vec2 cell = floor(p * 1.5), fp = fract(p * 1.5) - 0.5;
    float ph = fract(hash(cell) + t * 0.8);
    float r = length(fp);
    g += fp / max(r, 0.01) * sin((r - ph * 0.6) * 40.0) * (1.0 - ph) * smoothstep(0.5, 0.0, r) * 0.25 * uRain;
  }
  return normalize(vec3(-g.x, 1.0, -g.y));
}
float fbm2(vec2 p) { float a = 0.0, w = 0.5; for (int i = 0; i < 4; i++) { a += vnoise(p) * w; p = p * 2.03 + 17.1; w *= 0.5; } return a; }
vec2 flowNoiseGrad(vec2 p, vec2 dir, float t, out float h) {
  float ph0 = fract(t), ph1 = fract(t + 0.5);
  float w0 = 1.0 - abs(1.0 - 2.0 * ph0), w1 = 1.0 - w0;
  vec2 p0 = p - dir * ph0, p1 = p - dir * ph1 + 0.37;
  float e = 0.06;
  float a0 = fbm2(p0), a1 = fbm2(p1);
  h = a0 * w0 + a1 * w1;
  float gx = (fbm2(p0 + vec2(e, 0.0)) - a0) * w0 + (fbm2(p1 + vec2(e, 0.0)) - a1) * w1;
  float gy = (fbm2(p0 + vec2(0.0, e)) - a0) * w0 + (fbm2(p1 + vec2(0.0, e)) - a1) * w1;
  return vec2(gx, gy) / e;
}
vec3 flowWaterNormal(vec3 n, vec2 p, vec2 dir, float slope, float detail, out float hgt) {
  float spd = 0.9 + slope * 7.0;
  float t = uTime * spd * 0.7;
  float ph0 = fract(t), ph1 = fract(t + 0.5);
  float w0 = 1.0 - abs(1.0 - 2.0 * ph0), w1 = 1.0 - w0;
  vec2 p0 = p - dir * ph0 * 1.1, p1 = p - dir * ph1 * 1.1 + vec2(0.43, 0.29);
  vec3 a = waterNormal(p0 * 1.1, uTime * 1.15), b = waterNormal(p1 * 1.1, uTime * 1.15);
  vec2 gw = (a.xz * w0 + b.xz * w1) / sqrt(w0 * w0 + w1 * w1);
  vec2 q0 = p0 * 1.7, q1 = p1 * 1.7;
  float e = 0.08;
  float h0 = fbm2(q0), h1 = fbm2(q1);
  hgt = h0 * w0 + h1 * w1;
  vec2 gt = vec2(fbm2(q0 + vec2(e, 0.0)) - h0, fbm2(q0 + vec2(0.0, e)) - h0) * w0 + vec2(fbm2(q1 + vec2(e, 0.0)) - h1, fbm2(q1 + vec2(0.0, e)) - h1) * w1;
  gw -= gt / e * (0.012 + slope * 0.05);
  float chop = (1.25 + slope * 1.6) * detail;
  vec3 nb = normalize(n + vec3(0.0, 1.6, 0.0));
  return normalize(nb + vec3(gw.x, 0.0, gw.y) * chop);
}
vec2 flowGrad(vec2 p, float t) {
  vec2 g = vec2(0.0);
  g += vec2(cos(p.x * 3.1 + p.y * 0.7) * 0.04, cos((p.y - t * 2.2) * 2.6 + p.x * 0.9) * 0.08);
  g += vec2(cos(p.x * 7.3 - p.y * 1.3 + t) * 0.03, cos((p.y - t * 2.9) * 6.1 + p.x * 1.7) * 0.05);
  g += vec2(cos(p.x * 13.0 + p.y * 2.0) * 0.02, cos((p.y - t * 3.6) * 11.0 - p.x * 2.3) * 0.035);
  return g;
}
#if REFLECT > 0
vec4 ssr(vec3 wp, vec3 N) {
  vec3 vp = (viewMatrix * vec4(wp, 1.0)).xyz;
  vec3 vn = normalize((viewMatrix * vec4(N, 0.0)).xyz);
  vec3 dir = normalize(reflect(normalize(vp), vn));
  if (dir.z > 0.3) return vec4(0.0);
  float stepLen = REFLECT > 1 ? 0.45 : 0.9;
  vec3 p = vp + dir * stepLen * ign(gl_FragCoord.xy);
  for (int i = 0; i < SSR_STEPS; i++) {
    p += dir * stepLen;
    stepLen *= 1.16;
    vec4 cp = uProj * vec4(p, 1.0);
    if (cp.w <= 0.0) break;
    vec2 uv = cp.xy / cp.w * 0.5 + 0.5;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
    float d = texture2D(uSceneDepth, uv).r;
    float dd = -p.z - linZ(d);
    if (dd > 0.0 && dd < stepLen * 2.5 + 0.4) {
      vec3 a = p - dir * stepLen, b = p;
      for (int j = 0; j < 4; j++) {
        vec3 m = (a + b) * 0.5;
        vec4 cm = uProj * vec4(m, 1.0);
        if (-m.z > linZ(texture2D(uSceneDepth, cm.xy / cm.w * 0.5 + 0.5).r)) b = m; else a = m;
      }
      vec4 cb = uProj * vec4(b, 1.0);
      uv = cb.xy / cb.w * 0.5 + 0.5;
      if (texture2D(uSceneDepth, uv).r >= 0.99999) return vec4(0.0);
      vec2 e = smoothstep(0.0, 0.1, uv) * smoothstep(1.0, 0.9, uv);
      return vec4(texture2D(uSceneColor, uv).rgb, e.x * e.y * smoothstep(0.3, 0.0, dir.z));
    }
  }
  return vec4(0.0);
}
#endif
#endif

void main() {
  float flags = floor(vTint.a * 255.0 + 0.5);
  vec2 f = fract(vUV.xy);
  vec2 gx = dFdx(vUV.xy) * uLodScale / uAtlasGrid, gy = dFdy(vUV.xy) * uLodScale / uAtlasGrid;
  if (vUV.w < -0.5 && vUV.w > -99.5) {
    float m = floor(-vUV.w + 0.5);
    float lo = 1.5 / 16.0, hi = 14.5 / 16.0;
    if (mod(m, 2.0) > 0.5) f.x = max(f.x, lo);
    if (mod(floor(m / 2.0), 2.0) > 0.5) f.x = min(f.x, hi);
    if (mod(floor(m / 4.0), 2.0) > 0.5) f.y = max(f.y, lo);
    if (mod(floor(m / 8.0), 2.0) > 0.5) f.y = min(f.y, hi);
  }
  vec4 c = tileSample(vUV.z, f, gx, gy);
  if (bitf(flags, 1.0) > 0.5) c.rgb *= vTint.rgb;
  if (vUV.w > 0.5) {
    vec4 o = tileSample(vUV.w - 1.0, f, gx, gy);
    c.rgb = mix(c.rgb, o.rgb * vTint.rgb, o.a);
  }
  if (c.a < uAlphaTest) discard;
  vec3 cr = cross(dFdx(vWorld), dFdy(vWorld));
  float crl = length(cr);
  vec3 n = crl > 1e-10 ? cr / crl : vec3(0.0, 1.0, 0.0);
  float skyL = vLight.x;
  float sun = 1.0;
#if SHADOW_TAPS > 0
  if (uShadowOn > 0.5 && skyL > 0.6) sun = shadowFactor(n, bitf(flags, 4.0) > 0.5 || bitf(flags, 16.0) > 0.5);
#endif
#ifdef CLOUD_SHADOWS
  if (uCloudShadow > 0.0 && uSunDir.y > 0.05) {
    vec3 cp = vWorld + uSunDir * ((198.0 - vWorld.y) / max(uSunDir.y, 0.2));
    vec2 cuv = vec2((cp.x + uWorldOrigin.x + uCloudShift) / 1152.0, 1.0 - (cp.z + uWorldOrigin.y) / 1152.0);
    float tx = 1.0 / 96.0, cl = 0.0;
    for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) cl += texture2D(uCloudMap, cuv + vec2(float(i) - 1.0, float(j) - 1.0) * tx * 0.35).a;
    cl /= 9.0;
    float fade = 1.0 - smoothstep(80.0, 140.0, vFogDepth);
    sun *= 1.0 - smoothstep(0.25, 0.75, cl) * 0.28 * uCloudShadow * fade * smoothstep(0.05, 0.25, uSunDir.y);
  }
#endif
  float sky = curve(skyL) * uDay;
  sky *= mix(1.0, mix(0.55, 1.0, sun), smoothstep(0.6, 0.85, skyL) * smoothstep(0.2, 0.45, uDay));
  float dyn = 0.0;
  for (int i = 0; i < 4; i++) { vec4 L = uDynLights[i]; if (L.w > 0.0) dyn = max(dyn, (L.w - distance(vWorld, L.xyz)) / 15.0); }
  float blkRaw = max(vLight.y, dyn);
  float flick = blkRaw > 0.0 ? 1.0 + 0.035 * sin(uTime * 9.0 + dot(floor(vWorld), vec3(1.7, 2.3, 1.1))) : 1.0;
  float blk = curve(blkRaw) * flick;
  vec3 blockTint = vec3(1.0, 0.86, 0.66), skyTint = vec3(1.0);
#ifdef COLOR_LIGHT
  if (uVolOn > 0.5) {
    vec3 vp = (vWorld + n * 0.5 - uVolMin) / vec3(64.0, 48.0, 64.0);
    vec3 ve = min(vp, 1.0 - vp);
    float inside = clamp(min(ve.x, min(ve.y, ve.z)) * 16.0, 0.0, 1.0);
    if (inside > 0.0) {
      vec3 lc = texture(uLightVol, vp).rgb;
      float lm = max(lc.r, max(lc.g, lc.b));
      if (lm > 0.02) blockTint = mix(blockTint, lc / lm, inside * smoothstep(0.02, 0.1, lm));
      skyTint = mix(skyTint, texture(uSkyVol, vp).rgb, inside);
    }
  }
#endif
  vec3 light = max(vec3(sky) * uSkyColor * skyTint, vec3(blk) * blockTint);
  light = max(light, vec3(0.1 + uBrightness * 0.12) * vec3(0.92, 0.95, 1.0) + uAmbient * vec3(1.0, 0.78, 0.7));
  light = max(light, vec3(uVision));
  bool flowV = bitf(flags, 128.0) > 0.5;
  light *= flowV ? 1.0 : (0.42 + 0.58 * vLight.z) * vLight.w;
  light += vec3(uFlash * skyL);
  vec3 albedo = c.rgb;
  float open = smoothstep(0.85, 1.0, skyL);
#ifdef WET
  float wet = uRain * open * step(0.6, n.y);
  float puddle = wet * smoothstep(0.5, 0.75, vnoise(vWorld.xz * 0.32));
  albedo *= 1.0 - 0.32 * wet;
#endif
  vec3 col = albedo * light;
#ifdef LEAF_LIGHT
  if (bitf(flags, 16.0) > 0.5 || bitf(flags, 4.0) > 0.5) {
    vec3 V = normalize(vWorld - cameraPosition);
    float t = pow(max(dot(V, uSunDir), 0.0), 5.0);
    col += albedo * uSkyColor * t * 0.7 * uDay * sun * open;
  }
#endif
  if (bitf(flags, 8.0) > 0.5) col = max(col, albedo) * mix(1.0, uEmitBoost, 0.35);
#ifdef GLOW
  if (bitf(flags, 32.0) > 0.5) {
    float mx = max(albedo.r, max(albedo.g, albedo.b)), mn = min(albedo.r, min(albedo.g, albedo.b));
    float g = smoothstep(0.3, 0.6, (mx - mn) / max(mx, 0.001)) * smoothstep(0.3, 0.65, mx);
    col = mix(col, albedo * 1.15 * uEmitBoost, g * 0.75);
  }
#endif
#ifdef WET
  if (wet > 0.0) {
    vec3 V = normalize(cameraPosition - vWorld);
    float fres = 0.04 + 0.96 * pow(1.0 - max(V.y, 0.0), 5.0);
    vec3 R = reflect(-V, vec3(0.0, 1.0, 0.0));
    vec3 refl = mix(uFogColor, uSkyTop, smoothstep(0.0, 0.6, R.y)) * (0.35 + 0.65 * uDay);
    col = mix(col, refl, fres * (0.2 * wet + 0.65 * puddle));
  }
#endif
#ifdef CAUSTICS
  if (uUnderwater > 0.5) col *= 1.0 + caustic(vWorld.xz, uTime) * 0.4 * skyL * uDay;
#endif
  float alpha = c.a * uOpacity;
#ifdef IS_TRANS
  if (bitf(flags, 64.0) > 0.5) {
    vec3 V = normalize(cameraPosition - vWorld);
    bool top = n.y > 0.5;
    bool still = bitf(flags, 2.0) > 0.5;
    vec3 N = top ? waterNormal(vWorld.xz, uTime) : n;
    float streak = 0.0;
    if (!still) {
      vec2 dux = dFdx(vUV.xy), duy = dFdy(vUV.xy);
      vec3 dpx = dFdx(vWorld), dpy = dFdy(vWorld);
      float det = dux.x * duy.y - duy.x * dux.y;
      vec3 dpdv = abs(det) > 1e-9 ? (dpy * dux.x - dpx * dux.y) / det : vec3(0.0, -1.0, 0.0);
      vec3 fdir = normalize(dpdv + vec3(1e-5)) * (top ? -1.0 : 1.0);
      if (!top) fdir = vec3(0.0, -1.0, 0.0);
      vec3 sdir = normalize(cross(n, fdir) + vec3(1e-5));
      float along = dot(vWorld, fdir), across = dot(vWorld, sdir);
      float spd = top ? 1.0 : 2.6;
      vec2 g = flowGrad(vec2(across, along) * vec2(1.0, top ? 1.0 : 0.6), uTime * spd);
      if (top && flowV) {
        vec2 fv = vLight.zw * 2.0 - 1.0; float fs = length(fv); vec2 fdv = fs > 1e-3 ? fv / fs : vec2(1.0, 0.0);
        float h_; N = flowWaterNormal(normalize(vec3(fdv.x * fs * 0.6, 1.0, fdv.y * fs * 0.6)), vWorld.xz, fdv, 1.0 - inversesqrt(1.0 + fs * fs), 1.0, h_);
        fdir = vec3(fdv.x, 0.0, fdv.y); sdir = vec3(-fdv.y, 0.0, fdv.x); along = dot(vWorld, fdir); across = dot(vWorld, sdir);
      } else if (top) { float h_; N = flowWaterNormal(n, vWorld.xz, normalize(fdir.xz + vec2(1e-5)), 1.0 - n.y, 1.0, h_); }
      else N = normalize(n + sdir * g.x * 0.3 + fdir * g.y * 0.3);
      if (!top) streak = smoothstep(0.6, 0.85, vnoise(vec2(across * 12.0, along * 0.7 - uTime * 4.5))) * 0.45;
      else streak = smoothstep(0.72, 0.95, vnoise(vec2(across * 8.0, along * 1.2 - uTime * 2.4))) * 0.22;
    }
    float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
    vec3 R = reflect(-V, N);
    float skyVis = smoothstep(0.5, 1.0, skyL);
    vec3 skyRefl = mix(uFogColor, uSkyTop, smoothstep(-0.05, 0.6, R.y)) * mix(0.12, 1.0, skyVis);
    float spec = pow(max(dot(R, uSunDir), 0.0), 320.0) * 5.0 * uDay * (1.0 - uRain) * skyVis * sun;
    float wcode = vUV.w < -99.5 ? -vUV.w - 100.0 : 3.0;
    float wdep = mod(wcode, 16.0) + 0.9;
    float splash = floor(wcode / 16.0);
    vec3 wtint = vTint.rgb;
    vec3 shallowC = mix(vec3(0.32, 0.86, 0.82), wtint * 1.25, 0.35);
    vec3 deepC = mix(vec3(0.03, 0.17, 0.34), wtint * 0.35, 0.3);
#if WATER_Q > 0
    float white = 0.0, flowSlope = 0.0;
    vec2 distort = top ? N.xz * 0.04 : vec2(0.0);
    if (!still || splash > 0.5) {
      vec2 dux2 = dFdx(vUV.xy), duy2 = dFdy(vUV.xy);
      vec3 dpx2 = dFdx(vWorld), dpy2 = dFdy(vWorld);
      float det2 = dux2.x * duy2.y - duy2.x * dux2.y;
      vec3 fd = abs(det2) > 1e-9 ? normalize((dpy2 * dux2.x - dpx2 * dux2.y) / det2 + vec3(1e-5)) : vec3(0.0, -1.0, 0.0);
      if (top) fd = -fd; else fd = vec3(0.0, -1.0, 0.0);
      if (still) fd = vec3(1.0, 0.0, 0.0);
      vec3 sd = normalize(cross(n, fd) + vec3(1e-5));
      vec2 q = vec2(dot(vWorld, sd), dot(vWorld, fd));
      float hgt;
      float lod = clamp(length(fwidth(vWorld)) * 5.0, 0.0, 1.0);
      float detail = 1.0 - lod * 0.85;
      if (top) {
        float slope = 1.0 - n.y;
        vec3 nbase = n;
        vec2 fdv = normalize(fd.xz + vec2(1e-5));
        if (flowV) {
          vec2 fv = vLight.zw * 2.0 - 1.0; float fs = length(fv);
          fdv = fs > 1e-3 ? fv / fs : vec2(1.0, 0.0);
          slope = 1.0 - inversesqrt(1.0 + fs * fs);
          nbase = normalize(vec3(fdv.x * fs * 0.6, 1.0, fdv.y * fs * 0.6));
        }
        flowSlope = slope;
        hgt = 0.0;
        if (still) N = waterNormal(vWorld.xz, uTime);
        else N = flowWaterNormal(nbase, vWorld.xz, fdv, slope, detail, hgt);
        float churn = still ? 0.0 : smoothstep(0.72, 0.94, hgt) * smoothstep(0.1, 0.28, slope) * 0.7;
        float rim = splash > 1.5 ? smoothstep(0.66, 0.88, fbm2(vWorld.xz * 3.4 - fdv * uTime * 1.4 + vec2(uTime * 0.3, -uTime * 0.2))) * ((splash - 1.0) * 0.5) * 0.5 : 0.0;
        white = max(churn * 0.4, rim);
        distort = N.xz * (0.05 + slope * 0.08);
      } else {
        vec2 gr = flowNoiseGrad(q * vec2(3.0, 0.9), vec2(0.0, 1.0) * 3.2, uTime * 1.6, hgt);
        N = normalize(n + (sd * gr.x * 0.6 + fd * gr.y * 0.15) * 0.18 * detail);
        float sheets = fbm2(vec2(q.x * mix(1.5, 4.0, detail), q.y * 0.8 + uTime * 9.0));
        white = (smoothstep(0.42, 0.78, sheets) * 0.55 + smoothstep(0.62, 0.8, hgt) * 0.35) * mix(0.35, 1.0, detail);
        distort = vec2(gr.x * 0.012, 0.0);
      }
    }
    vec2 suv = gl_FragCoord.xy / uResolution;
    float wz = linZ(gl_FragCoord.z);
    float sd0 = linZ(texture2D(uSceneDepth, suv).r);
    vec2 ruv = suv + distort * clamp((sd0 - wz) * 0.4, 0.0, 1.0);
    if (linZ(texture2D(uSceneDepth, ruv).r) < wz) ruv = suv;
    vec3 refr = texture2D(uSceneColor, ruv).rgb;
    float dz = max(linZ(texture2D(uSceneDepth, ruv).r) - wz, 0.0);
    if (!top) dz = 1.4;
    vec3 absorb = exp(-dz * vec3(0.3, 0.07, 0.055));
    refr = mix(refr, refr * shallowC * 1.6 + shallowC * 0.08 * light, clamp(dz * 0.5, 0.0, 0.8));
    vec3 deep = deepC * light;
    vec3 body = mix(deep, refr, absorb);
    float rough = still ? 0.0 : top ? clamp((flowV ? flowSlope : 1.0 - n.y) * 4.0, 0.0, 1.0) : 1.0;
    body = mix(body, col, flowV ? 0.04 : mix(0.18, 0.08, rough));
    fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
    R = reflect(-V, N);
    skyRefl = mix(uFogColor, uSkyTop, smoothstep(-0.05, 0.6, R.y)) * mix(0.12, 1.0, skyVis);
    spec = pow(max(dot(R, uSunDir), 0.0), mix(320.0, 60.0, rough)) * mix(5.0, 1.2 * (1.0 - clamp(length(fwidth(vWorld)) * 4.0, 0.0, 0.9)), rough) * uDay * (1.0 - uRain) * skyVis * sun;
    vec3 refl = skyRefl;
#if REFLECT > 0
    if (top) { vec4 ss = ssr(vWorld, N); refl = mix(refl, ss.rgb, ss.a); }
#endif
    float foam = top ? (1.0 - smoothstep(0.0, still ? 0.3 : 0.18, dz)) * smoothstep(0.35, 0.8, vnoise(vWorld.xz * 5.0 + uTime * 0.6)) : 0.0;
    vec3 foamCol = vec3(0.92, 0.97, 1.0) * light * (0.55 + 0.45 * skyVis * uDay + 0.25);
    col = mix(body, refl, top ? fres * mix(1.0, 0.6, rough) : fres * 0.35) + spec;
    col = mix(col, foamCol, clamp(max(foam * 0.6, white), 0.0, 0.8));
    alpha = 1.0;
#else
    float shallow = exp(-wdep * 0.2);
    vec3 body = mix(deepC, shallowC, top ? shallow : 0.45) * light;
    body = mix(body, col, flowV ? 0.2 : 0.35);
    float glint = top ? smoothstep(0.62, 0.9, vnoise(vWorld.xz * 1.7 + vec2(uTime * 0.35, -uTime * 0.27))) * 0.12 * shallow * uDay * skyVis : 0.0;
    col = mix(body, skyRefl, fres * 0.65) + spec + (streak * 0.6 + glint) * light;
    alpha = clamp(mix(0.9, 0.42, top ? shallow : 0.3) + fres * 0.25, 0.0, 1.0);
#endif
  }
#endif
  if (uAtmoOn > 0.5 && uUnderwater < 0.5) col = atmoApply(col, vWorld, cameraPosition);
  float fog = smoothstep(uFogNear, uFogFar, vFogDepth);
  gl_FragColor = vec4(mix(col, uFogColor, fog), alpha);
}
`;

export function chunkDefines(fx: ChunkFx, pass: 'opaque' | 'cutout' | 'trans'): Record<string, string | number | boolean> {
  const d: Record<string, string | number | boolean> = { SHADOW_TAPS: pass === 'trans' ? 0 : fx.shadowTaps };
  if (fx.cloudShadows) d.CLOUD_SHADOWS = 1;
  if (fx.colorLight) d.COLOR_LIGHT = 1;
  if (fx.wet && pass === 'opaque') d.WET = 1;
  if (fx.caustics && pass !== 'trans') d.CAUSTICS = 1;
  if (fx.leafLight && pass === 'cutout') d.LEAF_LIGHT = 1;
  if (fx.glow && pass === 'opaque') d.GLOW = 1;
  if (pass === 'trans') {
    d.IS_TRANS = 1;
    d.WATER_Q = fx.water;
    d.REFLECT = fx.water > 0 ? fx.reflect : 0;
    d.SSR_STEPS = fx.reflect > 1 ? 28 : 14;
  }
  return d;
}

export function createChunkMaterial(u: WorldUniforms, pass: 'opaque' | 'cutout' | 'trans', fx: ChunkFx = FX_LOW): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...u, uAlphaTest: { value: pass === 'opaque' ? 0.0 : pass === 'cutout' ? 0.5 : 0.02 }, uOpacity: { value: pass === 'trans' ? 0.8 : 1 } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    defines: chunkDefines(fx, pass),
    transparent: pass === 'trans',
    depthWrite: true,
    side: THREE.FrontSide,
  });
}

export function setChunkFx(m: THREE.ShaderMaterial, fx: ChunkFx, pass: 'opaque' | 'cutout' | 'trans'): void {
  const next = chunkDefines(fx, pass);
  if (JSON.stringify(next) === JSON.stringify(m.defines)) return;
  m.defines = next;
  m.needsUpdate = true;
}

export function chunkGeometry(b: { pos: Int16Array; uv: Int16Array; light: Uint8Array; tint: Uint8Array; idx: Uint16Array | Uint32Array }, height: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const S = POS_SCALE;
  g.setAttribute('position', new THREE.BufferAttribute(b.pos, 3));
  g.setAttribute('aUV', new THREE.BufferAttribute(b.uv, 4));
  g.setAttribute('aLight', new THREE.BufferAttribute(b.light, 4, true));
  g.setAttribute('aTint', new THREE.BufferAttribute(b.tint, 4, true));
  g.setIndex(new THREE.BufferAttribute(b.idx, 1));
  g.boundingBox = new THREE.Box3(new THREE.Vector3(0, -Y_BIAS * S, 0), new THREE.Vector3(16 * S, (height - Y_BIAS) * S, 16 * S));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(8 * S, (height / 2 - Y_BIAS) * S, 8 * S), Math.sqrt(128 + (height / 2) ** 2) * S);
  return g;
}

export const DEPTH_MATERIAL = new THREE.ShaderMaterial({
  vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }',
  colorWrite: false,
  side: THREE.DoubleSide,
});

export function createTerrainDepthMaterial(u: WorldUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uAtlas: u.uAtlas, uAtlasGrid: u.uAtlasGrid, uTexel: u.uTexel, uTime: u.uTime, uWind: u.uWind },
    vertexShader: /* glsl */ `
      attribute vec4 aUV; attribute vec4 aTint; uniform float uTime; uniform float uWind; varying vec3 vT;
      ${COMMON}
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        float flags = floor(aTint.a * 255.0 + 0.5);
        vec2 tuv = aUV.xy / ${POS_SCALE.toFixed(1)};
        float sway = 0.7 + uWind;
        if (bitf(flags, 4.0) > 0.5) { float w = clamp(1.0 - tuv.y, 0.0, 1.0); world.x += sin(uTime * 1.6 + world.x * 0.7 + world.z * 0.4) * 0.05 * w * sway; world.z += cos(uTime * 1.3 + world.z * 0.6) * 0.04 * w * sway; }
        if (bitf(flags, 16.0) > 0.5) { float ph = uTime * 1.3 + world.x * 0.55 + world.y * 0.35 + world.z * 0.45; world.x += sin(ph) * 0.018 * sway; world.z += cos(ph * 1.27) * 0.018 * sway; world.y += sin(ph * 0.83) * 0.008 * sway; }
        vT = vec3(tuv, aUV.z);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas; uniform vec2 uAtlasGrid; uniform float uTexel; varying vec3 vT;
      void main() {
        float tile = floor(vT.z + 0.5);
        float col = mod(tile, uAtlasGrid.x); float row = floor(tile / uAtlasGrid.x + 0.0001);
        vec2 uv = (vec2(col, row) + clamp(fract(vT.xy), vec2(uTexel), vec2(1.0 - uTexel))) / uAtlasGrid;
        if (textureLod(uAtlas, uv, 0.0).a < 0.5) discard;
        gl_FragColor = vec4(1.0);
      }`,
    colorWrite: false,
    side: THREE.DoubleSide,
  });
}

export function createEntityMaterial(u: WorldUniforms, map: THREE.Texture | null = null): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uFogColor: u.uFogColor, uFogNear: u.uFogNear, uFogFar: u.uFogFar, uLight: { value: 1 }, uHurt: { value: 0 },
      uAtmo: u.uAtmo, uAtmoColor: u.uAtmoColor, uMistColor: u.uMistColor, uAtmoOn: u.uAtmoOn, uUnderwater: u.uUnderwater,
      uMap: { value: map }, uUseMap: { value: map ? 1 : 0 }, uEmissive: { value: 0 }, uOpacity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      varying vec3 vColor;
      varying vec2 vUv;
      varying float vFog;
      varying float vShade;
      varying vec3 vWp;
      void main() {
        vColor = color;
        vWp = (modelMatrix * vec4(position, 1.0)).xyz;
        vUv = uv;
        vec3 n = normalize(mat3(modelMatrix) * normal);
        vShade = 0.62 + 0.38 * max(n.y, 0.0) + 0.16 * abs(n.z) - 0.1 * max(-n.y, 0.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vFog = length(mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${ATMO_GLSL}
      uniform float uAtmoOn; uniform float uUnderwater;
      uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar; uniform float uLight; uniform float uHurt;
      uniform sampler2D uMap; uniform float uUseMap; uniform float uEmissive; uniform float uOpacity;
      varying vec3 vColor; varying vec2 vUv; varying float vFog; varying float vShade; varying vec3 vWp;
      void main() {
        vec4 base = vec4(vColor, 1.0);
        if (uUseMap > 0.5) { base = texture2D(uMap, vUv); if (base.a < 0.5) discard; }
        float l = mix(uLight * vShade, 1.0, uEmissive);
        vec3 c = base.rgb * l;
        c = mix(c, vec3(1.0, 0.15, 0.1), uHurt * 0.55);
        if (uAtmoOn > 0.5 && uUnderwater < 0.5) c = atmoApply(c, vWp, cameraPosition);
        gl_FragColor = vec4(mix(c, uFogColor, smoothstep(uFogNear, uFogFar, vFog)), uOpacity);
      }`,
  });
}
