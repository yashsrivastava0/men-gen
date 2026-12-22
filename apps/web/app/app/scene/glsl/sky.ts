import { CLOUD_WRAP, MAX_CLOUDS, MAX_PUFFS, MAX_PUFFS_PER_CLOUD } from "../clouds";
import { NOISE, OUTPUT, OUTPUT_TAIL } from "./common";

export const SKY_VERTEX = /* glsl */ `
varying vec2 vNdc;
void main() {
  vNdc = position.xy;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/**
 * The whole sky in one full-screen pass: gradient, sun and halo, moon, stars, cumulus clouds,
 * and the far distance (blue ridges, soft hills, a tree line) with haze at the horizon.
 */
export const SKY_FRAGMENT = /* glsl */ `
#define MAX_CLOUDS ${MAX_CLOUDS}
#define MAX_PUFFS ${MAX_PUFFS}
#define MAX_PER_CLOUD ${MAX_PUFFS_PER_CLOUD}
#define WRAP ${CLOUD_WRAP.toFixed(5)}

uniform float uTime;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamFwd;
uniform vec2 uTanHalf;
uniform float uPxAngle;
uniform float uDpr;

uniform vec3 uZenith;
uniform vec3 uUpper;
uniform vec3 uHorizon;
uniform vec3 uHaze;
uniform vec3 uGlow;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunIntensity;
uniform vec3 uMoonDir;
uniform vec3 uMoonColor;
uniform float uMoonIntensity;
uniform float uStars;

uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform vec3 uCloudBase;
uniform vec3 uCloudRim;
uniform float uCloudOpacity;
uniform vec3 uCloudLight;
uniform float uCloudShift;
uniform vec4 uClouds[MAX_CLOUDS];
uniform vec4 uCloudInfo[MAX_CLOUDS];
uniform vec4 uPuffs[MAX_PUFFS];
uniform int uCloudCount;
uniform int uOctaves;

uniform vec3 uMountain;
uniform vec3 uHill;
uniform vec3 uTrees;
uniform vec3 uTreesLit;
uniform vec3 uFarGround;

varying vec2 vNdc;

${NOISE}
${OUTPUT}

float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

vec3 skyGradient(vec3 dir, float el) {
  float e = max(el, 0.0);
  vec3 c = mix(uHorizon, uUpper, pow(smoothstep(0.0, 0.3, e), 0.75));
  c = mix(c, uZenith, smoothstep(0.1, 0.78, e));
  // the bright band right at the horizon
  c = mix(c, uHaze, exp(-e * 34.0) * 0.8);
  // warm glow on the sun's side of the horizon (dawn, golden hour)
  vec2 h = normalize(dir.xz + vec2(0.00001));
  vec2 s = normalize(uSunDir.xz + vec2(0.00001));
  float side = max(dot(h, s), 0.0);
  c += uGlow * pow(side, 5.0) * exp(-e * 7.0) * 0.55;
  return c;
}

vec3 starLayer(vec2 p, float cell, float density, float gain) {
  vec2 g = p / cell;
  vec2 id = floor(g);
  vec2 f = fract(g);
  float h = hash12(id + 13.7);
  if (h > density) return vec3(0.0);
  vec2 pos = 0.18 + 0.64 * hash22(id + 3.1);
  float d = length(f - pos) * cell / uPxAngle;
  float mag = pow(hash12(id + 7.3), 9.0);
  float sigma = (0.42 + 0.55 * mag) * uDpr;
  float core = exp(-d * d / (2.0 * sigma * sigma));
  float tw = 1.0 + 0.12 * smoothstep(0.2, 0.6, mag) * sin(uTime * (1.3 + 2.1 * h) + h * 40.0);
  vec3 tint = mix(vec3(0.74, 0.83, 1.0), vec3(1.0, 0.9, 0.8), hash12(id + 1.9));
  return tint * core * (0.012 + 1.5 * mag) * gain * tw;
}

vec3 stars(vec3 dir, float az, float el) {
  vec2 p = vec2(az * cos(el), el);
  vec3 band = normalize(vec3(0.42, 0.55, 0.72));
  float mw = exp(-pow(dot(dir, band) / 0.2, 2.0));
  vec3 s = starLayer(p, 0.0042, 0.12 + 0.4 * mw, 1.0)
         + starLayer(p + 0.31, 0.014, 0.45, 1.0);
  // a faint, cool haze of distant stars along the band
  float mottled = 0.5 + 0.5 * fbm(p * 18.0, 3);
  s += vec3(0.45, 0.52, 0.7) * mw * mottled * 0.012;
  return s * smoothstep(0.0, 0.22, el);
}

vec4 moonDisc(vec3 dir) {
  float size = 0.0165;
  vec3 right = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, uMoonDir);
  vec3 d = dir - uMoonDir;
  vec2 q = vec2(dot(d, right), dot(d, up)) / size;
  float r = length(q);
  float aa = uPxAngle / size * 1.5;
  float disc = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, r);
  if (disc <= 0.0) return vec4(0.0);
  vec3 n = vec3(q, sqrt(max(1.0 - r * r, 0.0)));
  float lit = smoothstep(-0.12, 0.3, dot(n, normalize(vec3(-0.5, 0.25, 0.83))));
  float maria = 0.78 + 0.22 * smoothstep(-0.25, 0.35, fbm(q * 1.6 + 4.0, 4));
  vec3 c = uMoonColor * (0.06 + 1.25 * lit * maria) * (0.9 + 0.1 * n.z);
  return vec4(c, disc);
}

vec4 clouds(float az, float el, float angS, float angM) {
  vec3 acc = vec3(0.0);
  float alpha = 0.0;
  vec3 L = normalize(uCloudLight);
  for (int c = 0; c < MAX_CLOUDS; c++) {
    if (c >= uCloudCount) break;
    vec4 cl = uClouds[c];
    vec4 info = uCloudInfo[c];
    float caz = mod(cl.x + uCloudShift + WRAP, 2.0 * WRAP) - WRAP;
    float H = cl.w;
    vec2 p = vec2(az - caz, el - cl.y) / H;
    if (abs(p.x) > cl.z / H + 0.35 || p.y < -0.12 || p.y > 1.3) continue;
    float seed = info.w;
    float slow = uTime * 0.012;
    vec2 warp = vec2(fbm(p * 2.1 + vec2(seed, slow), uOctaves), fbm(p * 2.1 + vec2(seed + 7.3, -slow), uOctaves));
    vec2 q = p + warp * 0.075;
    float sdf = 1000.0;
    float W = 0.0;
    vec2 G = vec2(0.0);
    int first = int(info.x);
    int cnt = int(info.y);
    for (int i = 0; i < MAX_PER_CLOUD; i++) {
      if (i >= cnt) break;
      vec4 pf = uPuffs[first + i];
      vec2 d = q - pf.xy;
      float d2 = dot(d, d);
      float r = pf.z;
      sdf = smin(sdf, sqrt(d2) - r, r * 0.45);
      float z2 = r * r - d2;
      if (z2 > 0.0) {
        float z = sqrt(z2);
        float w = exp((z + pf.w) * 5.0);
        W += w;
        G += w * (-d / max(z, r * 0.14));
      }
    }
    float detail = fbm(q * 6.5 + vec2(seed * 2.0, slow * 2.0), uOctaves);
    sdf += detail * 0.055;
    float aa = fwidth(sdf) * 1.1 + 0.0015;
    float cov = 1.0 - smoothstep(-aa, aa, sdf);
    // flat, slightly ragged base
    cov *= smoothstep(-0.03, 0.06, q.y + detail * 0.05);
    if (cov < 0.002) continue;
    vec3 nPuff = normalize(vec3(W > 0.0 ? -G / W : vec2(0.0), 1.0));
    // the cloud as one rounded volume, with the billows on top of it
    vec2 dome = vec2(q.x / (cl.z / H + 0.001) * 0.7, (q.y - 0.45) * 0.9);
    vec3 nDome = normalize(vec3(dome, 0.75));
    vec3 n = normalize(mix(nDome, nPuff, 0.55) + vec3(detail * 0.35, detail * 0.25, 0.0));
    float ndl = dot(n, L);
    float lit = smoothstep(-0.55, 0.9, ndl);
    float hgt = clamp(q.y, 0.0, 1.0);
    vec3 col = mix(uCloudShade, uCloudLit, lit);
    col = mix(uCloudBase, col, smoothstep(0.0, 0.45, hgt + lit * 0.18));
    col *= 0.95 + 0.14 * detail;
    // silver lining near the sun or moon, and light scattered forward through thin edges
    float edge = 1.0 - smoothstep(0.0, 0.07, -sdf);
    float rim = exp(-angS * 3.2) * uSunIntensity + exp(-angM * 5.0) * uMoonIntensity * 0.7;
    col += uCloudRim * edge * rim * 0.85;
    col += uSunColor * exp(-angS * 6.0) * uSunIntensity * 0.3;
    col = mix(col, uHaze, info.z);
    float a = cov * uCloudOpacity;
    acc = col * a + acc * (1.0 - a);
    alpha = a + alpha * (1.0 - a);
  }
  return vec4(acc, alpha);
}

float treeTop(float az) {
  float cw = 0.0042;
  float x = az / cw;
  float i0 = floor(x);
  float top = -1.0;
  for (int k = -1; k <= 1; k++) {
    float id = i0 + float(k);
    float h = hash12(vec2(id, 4.2));
    float cx = (id + 0.5 + (h - 0.5) * 0.7) * cw;
    float r = cw * (0.75 + 0.65 * hash12(vec2(id, 9.1)));
    float grove = 0.0035 + 0.0055 * (0.5 + gnoise(vec2(id * 0.06, 1.1)));
    float dx = (az - cx) / r;
    if (abs(dx) < 1.0) top = max(top, grove + r * 0.85 * sqrt(1.0 - dx * dx));
  }
  float present = smoothstep(-0.12, 0.12, gnoise(vec2(az * 2.6, 7.7)) + 0.08);
  return mix(-1.0, top, present);
}

vec3 distanceLayers(vec3 col, float az, float el) {
  if (el > 0.07) return col;
  float aa = uPxAngle * 1.1;
  // far ridges, blue with distance, paler at their feet
  float m = 0.004 + 0.03 * smoothstep(-0.32, 0.42, fbm(vec2(az * 2.2 + 11.0, 0.5), 5));
  float mMask = 1.0 - smoothstep(m - aa, m + aa, el);
  float mShade = 0.5 + 0.5 * gnoise(vec2(az * 26.0, el * 60.0));
  vec3 mCol = mix(uMountain * (0.92 + 0.1 * mShade), uHaze, 0.2 + 0.6 * (1.0 - smoothstep(0.0, m, el)));
  col = mix(col, mCol, mMask * 0.92);
  // soft green hills nearer
  float hl = 0.0022 + 0.0065 * (0.5 + gnoise(vec2(az * 6.0 + 3.0, 2.0))) + 0.0025 * gnoise(vec2(az * 21.0, 5.0));
  float hMask = 1.0 - smoothstep(hl - aa, hl + aa, el);
  vec3 hCol = mix(uHill, uHaze, 0.3 + 0.35 * (1.0 - smoothstep(0.0, hl, el)));
  col = mix(col, hCol, hMask);
  // the tree line along the far edge of the meadow, sunlit on top
  float tt = treeTop(az);
  float tMask = 1.0 - smoothstep(tt - aa, tt + aa, el);
  float tLit = smoothstep(tt - 0.0025, tt, el);
  vec3 tCol = mix(uTrees, uTreesLit, tLit * 0.55);
  tCol = mix(tCol, uHaze, 0.22 + 0.25 * (1.0 - smoothstep(-0.002, tt, el)));
  col = mix(col, tCol, tMask * step(0.0, tt));
  // below the horizon line: the far meadow fading into haze
  float g = 1.0 - smoothstep(-0.0035 - aa, -0.0035 + aa, el);
  col = mix(col, uFarGround, g);
  return col;
}

void main() {
  vec3 dir = normalize(uCamFwd + uCamRight * vNdc.x * uTanHalf.x + uCamUp * vNdc.y * uTanHalf.y);
  float el = asin(clamp(dir.y, -1.0, 1.0));
  float az = atan(dir.x, -dir.z);
  vec3 col;
  if (el < -0.03) {
    col = uFarGround;
  } else {
    col = skyGradient(dir, el);
    float angS = acos(clamp(dot(dir, uSunDir), -1.0, 1.0));
    float angM = acos(clamp(dot(dir, uMoonDir), -1.0, 1.0));
    if (uStars > 0.001) col += stars(dir, az, el) * uStars;
    col += uMoonColor * (exp(-angM * 26.0) * 0.07 + exp(-angM * 5.0) * 0.035) * uMoonIntensity;
    vec4 moon = moonDisc(dir);
    col = mix(col, moon.rgb, moon.a * uMoonIntensity);
    float halo = exp(-angS * 16.0) * 0.55 + exp(-angS * 3.6) * 0.22 + exp(-angS * 1.1) * 0.05;
    col += uSunColor * halo * uSunIntensity;
    float sunSize = 0.0105;
    float disc = 1.0 - smoothstep(sunSize - uPxAngle, sunSize + uPxAngle, angS);
    vec4 cl = clouds(az, el, angS, angM);
    col = col * (1.0 - cl.a) + cl.rgb;
    col += uSunColor * disc * uSunIntensity * 3.0 * (1.0 - cl.a);
    col = distanceLayers(col, az, el);
  }
  gl_FragColor = vec4(finishColor(col), 1.0);
  ${OUTPUT_TAIL}
}
`;
