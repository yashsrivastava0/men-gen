import {
  CLOUD_TILE_H,
  CLOUD_TILE_W,
  CLOUD_WRAP,
  CLOUD_Y_MIN,
  CLOUD_Y_SPAN,
  MAX_CLOUDS,
  MAX_PUFFS_PER_CLOUD,
} from "../clouds";
import { NOISE, OUTPUT, OUTPUT_TAIL } from "./common";

export const SKY_VERTEX = /* glsl */ `
varying vec2 vNdc;
void main() {
  vNdc = position.xy;
  // at the far plane: drawn after the meadow, the depth test skips every pixel already covered
  gl_Position = vec4(position.xy, 0.99999, 1.0);
}
`;

const CLOUD_CONSTANTS = /* glsl */ `
#define MAX_CLOUDS ${MAX_CLOUDS}
#define MAX_PER_CLOUD ${MAX_PUFFS_PER_CLOUD}
#define TILE_W ${CLOUD_TILE_W.toFixed(1)}
#define TILE_H ${CLOUD_TILE_H.toFixed(1)}
#define Y_MIN ${CLOUD_Y_MIN.toFixed(3)}
#define Y_SPAN ${CLOUD_Y_SPAN.toFixed(3)}
float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
// The puff union of cloud c at q (cloud units): x = outline, y = smoother body.
vec2 puffUnion(sampler2D puffTex, vec4 info, vec2 q) {
  float sdf = 1000.0;
  float body = 1000.0;
  int first = int(info.x);
  int cnt = int(info.y);
  for (int i = 0; i < MAX_PER_CLOUD; i++) {
    if (i >= cnt) break;
    vec4 pf = texelFetch(puffTex, ivec2(first + i, 0), 0);
    float d = length(q - pf.xy) - pf.z;
    sdf = smin(sdf, d, pf.z * 0.55);
    body = smin(body, d, 0.32);
  }
  return vec2(sdf, body);
}
`;

/**
 * Bakes every cloud's puff union into its tile (run once, and again after a lost context):
 * red the outline, green the smoother body, blue and alpha the body's gradient. The gradient is
 * baked (central differences, once) rather than taken from screen derivatives of the filtered
 * tile, which are constant across each texel: under a low golden-hour sun those facets showed as
 * pits and seams in the cloud tops.
 */
export const CLOUD_BAKE_FRAGMENT = /* glsl */ `
uniform vec4 uClouds[${MAX_CLOUDS}];
uniform vec4 uCloudInfo[${MAX_CLOUDS}];
uniform sampler2D uPuffTex;
${CLOUD_CONSTANTS}
void main() {
  vec2 fc = gl_FragCoord.xy;
  int c = int(floor(fc.y / TILE_H));
  vec2 local = vec2(fc.x / TILE_W, (fc.y - float(c) * TILE_H) / TILE_H);
  vec4 cl = uClouds[c];
  vec4 info = uCloudInfo[c];
  float halfQ = cl.z / cl.w;
  vec2 q = vec2((local.x * 2.0 - 1.0) * halfQ, Y_MIN + local.y * Y_SPAN);
  vec2 u = puffUnion(uPuffTex, info, q);
  const float e = 0.03;
  vec2 grad = vec2(
    puffUnion(uPuffTex, info, q + vec2(e, 0.0)).y - puffUnion(uPuffTex, info, q - vec2(e, 0.0)).y,
    puffUnion(uPuffTex, info, q + vec2(0.0, e)).y - puffUnion(uPuffTex, info, q - vec2(0.0, e)).y
  ) / (2.0 * e);
  gl_FragColor = vec4(clamp(u, -2.0, 2.0), clamp(grad, -4.0, 4.0));
}
`;

/**
 * The whole sky in one full-screen pass: gradient, sun and halo, moon, stars, cumulus clouds,
 * and the far distance (blue ridges, soft hills, a tree line) with haze at the horizon.
 */
export const SKY_FRAGMENT = /* glsl */ `
#define WRAP ${CLOUD_WRAP.toFixed(5)}
${CLOUD_CONSTANTS}
uniform sampler2D uCloudSdf;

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
uniform vec3 uBand;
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
uniform sampler2D uPuffTex;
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

vec3 skyGradient(vec3 dir, float el) {
  float e = max(el, 0.0);
  // horizon -> a pale band -> upper -> zenith: warm horizons never blend into lilac across the sky
  vec3 c = mix(uHorizon, uBand, smoothstep(0.0, 0.07, e));
  c = mix(c, uUpper, smoothstep(0.03, 0.3, e));
  c = mix(c, uZenith, smoothstep(0.1, 0.62, e));
  // the bright band right at the horizon
  c = mix(c, uHaze, exp(-e * 34.0) * 0.8);
  // warm glow on the sun's side of the horizon (dawn, golden hour)
  vec2 h = normalize(dir.xz + vec2(0.00001));
  vec2 s = normalize(uSunDir.xz + vec2(0.00001));
  float side = max(dot(h, s), 0.0);
  c += uGlow * pow(side, 5.0) * exp(-e * 13.0) * 0.55;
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
  float k = dot(dir, band) / 0.2;
  float mw = exp(-k * k);
  // A phone sees a wider sky in fewer pixels: thin the stars so the field stays as calm as on a
  // laptop (0.00078 rad per CSS pixel is the 1440 x 900 hero). Behind the headline (top centre of
  // the screen) they are fainter, so the words never sit on a busy sky.
  float thin = clamp(pow(0.00078 / max(uPxAngle * uDpr, 1e-6), 1.5), 0.45, 1.0);
  vec2 d = (vNdc - vec2(0.0, 0.6)) / vec2(0.9, 0.32);
  float calm = 1.0 - 0.5 * exp(-dot(d, d) * 1.6);
  vec3 s = starLayer(p, 0.0042, (0.12 + 0.4 * mw) * thin, calm)
         + starLayer(p + 0.31, 0.014, 0.45 * thin, calm);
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
    float dx = az - caz;
    float de = el - cl.y;
    float H = cl.w;
    if (abs(dx) > cl.z || de < -0.03 * H || de > 1.45 * H) continue;
    vec2 p = vec2(dx, de) / H;
#ifndef CLOUD_LOOP
    // far outside the outline (beyond any wobble or roughness): one lookup and move on
    vec2 tile0 = vec2(p.x / (cl.z / H) * 0.5 + 0.5, clamp((p.y - Y_MIN) / Y_SPAN, 0.5 / TILE_H, 1.0 - 0.5 / TILE_H));
    if (texture2D(uCloudSdf, vec2(tile0.x, (float(c) + tile0.y) / float(MAX_CLOUDS))).x > 0.26) continue;
#endif
    float seed = info.w;
    float slow = uTime * 0.01;
    // the whole outline wobbles slowly, as cumulus do
    vec2 warp = vec2(gnoise(p * 1.6 + vec2(seed, slow)), gnoise(p * 1.6 + vec2(seed + 7.3, -slow)));
    vec2 q = p + warp * 0.07;
    // smooth union of the puffs: the cloud's outline, with no seams inside
#ifdef CLOUD_LOOP
    vec2 un = puffUnion(uPuffTex, info, q);
#else
    // the baked union and its gradient: one filtered lookup instead of a loop over the puffs
    vec2 tuv = vec2(q.x / (cl.z / H) * 0.5 + 0.5, clamp((q.y - Y_MIN) / Y_SPAN, 0.5 / TILE_H, 1.0 - 0.5 / TILE_H));
    vec4 baked = texture2D(uCloudSdf, vec2(tuv.x, (float(c) + tuv.y) / float(MAX_CLOUDS)));
    vec2 un = baked.xy;
#endif
    float sdf = un.x;
    float body = un.y;
    // cauliflower edge: rougher toward the top, calmer at the base. The billows are rounded
    // (a soft absolute value): a sharp crease between them read as a dimple in grazing light.
    float top = smoothstep(0.1, 0.8, q.y);
    float broad;
    float detail = fbmSplit(q * 5.2 + vec2(seed * 2.0, slow * 1.5), uOctaves, broad);
    float lumps = gnoise(q * 3.1 + vec2(seed, slow));
    float fine = gnoise(q * 6.7 - vec2(slow, seed));
    float crease = lumps + 0.35 * fine;
    float disp = detail * mix(0.035, 0.08, top) - (sqrt(crease * crease + 0.012) - 0.11) * 0.035 * top;
    // the noise roughens the outline only: it never eats holes into the body
    disp = min(disp, max(-sdf, 0.0) * 0.6 + 0.012);
    float edgeSdf = sdf + disp;
    // pixel size in cloud units (no screen derivatives here: neighbours may have skipped this cloud)
    float aa = uPxAngle / H * 1.3 + 0.004;
    float cov = 1.0 - smoothstep(-aa, aa * 1.5, edgeSdf);
    // inside, the cloud thins toward its rim a little (soft, not cut-out; from the smooth outline,
    // so the noise never leaves see-through specks inside the body)
    cov *= mix(0.82, 1.0, smoothstep(0.0, 0.1, -(sdf + disp * 0.35)));
    // a flat-ish base, feathered with noise
    float baseLine = q.y + detail * 0.08 + lumps * 0.02;
    cov *= smoothstep(-0.02, 0.16, baseLine);
    // screen derivatives first (they need every pixel of the quad), then skip empty sky
#ifdef CLOUD_LOOP
    vec2 g = vec2(dFdx(body), dFdy(body));
#else
    vec2 g = baked.zw;
#endif
    vec2 bulge = vec2(dFdx(lumps), dFdy(lumps)) * H / uPxAngle;
    if (cov < 0.003) continue;
    // normal: the edge turns away from the viewer, billows bulge, the whole cloud is round.
    // Billows tilt the normal less when the light grazes the cloud (dawn, golden hour), where the
    // same tilt makes far more contrast.
    // (soft normalisation: where two lobes meet, the gradient passes through zero and a hard
    // normalise flipped the normal across a sharp line; here the tilt fades out over the crease)
    vec2 n2 = g * inversesqrt(dot(g, g) + 0.25);
    float edgeTilt = 1.0 - smoothstep(0.0, 0.32, max(-sdf, -body));
    vec2 dome = vec2(q.x / (cl.z / H) * 0.6, (q.y - 0.42) * 0.8);
    float relief = mix(0.012, 0.03, smoothstep(0.1, 0.5, L.z));
    vec3 n = normalize(vec3(dome + n2 * edgeTilt * 1.1 - clamp(bulge * relief, -0.3, 0.3), 1.0));
    float ndl = dot(n, L);
    float lit = smoothstep(-0.55, 0.85, ndl);
    float hgt = clamp(q.y, 0.0, 1.0);
    vec3 col = mix(uCloudShade, uCloudLit, lit);
    // the base is in its own shade, cooler and darker, fading up into the body
    col = mix(uCloudBase, col, smoothstep(0.02, 0.5, hgt + lit * 0.2 + detail * 0.12));
    // broad, soft variation only: fine octaves on the body read as grain
    col *= 0.965 + 0.09 * broad;
    // a gentle bright rim on the side the light comes from
    float rimSide = max(dot(n2, normalize(L.xy + vec2(0.0001))), 0.0) * 1.12;
    col += uCloudRim * edgeTilt * edgeTilt * rimSide * 0.28;
    // silver lining when the sun or moon is close behind
    float near = exp(-angS * 3.2) * uSunIntensity + exp(-angM * 4.5) * uMoonIntensity * 0.8;
    col += uCloudRim * edgeTilt * near * 0.6;
    col += uSunColor * exp(-angS * 6.0) * uSunIntensity * 0.25;
    col = mix(col, uHaze, info.z);
    float a = cov * uCloudOpacity * mix(1.0, 0.8, info.z);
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
  if (el > 0.04) return col;
  float aa = uPxAngle * 1.1;
  // far ridges, blue with distance, paler at their feet
  float m = 0.004 + 0.03 * smoothstep(-0.32, 0.42, fbm(vec2(az * 2.2 + 11.0, 0.5), 4));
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
    float halo = exp(-angS * 16.0) * 0.55 + exp(-angS * 3.6) * 0.18;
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
