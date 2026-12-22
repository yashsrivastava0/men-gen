/**
 * GLSL shared by the meadow's materials. Every material is a three.js ShaderMaterial, compiled as
 * GLSL ES 3.00 with the GLSL 1 aliases three adds (attribute, varying, gl_FragColor).
 */

export const NOISE = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
// gradient noise, about -0.7..0.7
float gnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(hash22(i) * 2.0 - 1.0, f);
  float b = dot(hash22(i + vec2(1.0, 0.0)) * 2.0 - 1.0, f - vec2(1.0, 0.0));
  float c = dot(hash22(i + vec2(0.0, 1.0)) * 2.0 - 1.0, f - vec2(0.0, 1.0));
  float d = dot(hash22(i + vec2(1.0, 1.0)) * 2.0 - 1.0, f - vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p, int octaves) {
  float s = 0.0;
  float a = 0.5;
  mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 6; i++) {
    if (i >= octaves) break;
    s += a * gnoise(p);
    p = r * p * 2.03 + vec2(17.1, 3.7);
    a *= 0.5;
  }
  return s;
}
// fbm that also returns its first two octaves (the broad shape) in \`broad\`
float fbmSplit(vec2 p, int octaves, out float broad) {
  float s = 0.0;
  float a = 0.5;
  broad = 0.0;
  mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 6; i++) {
    if (i >= octaves) break;
    s += a * gnoise(p);
    if (i == 1) broad = s;
    p = r * p * 2.03 + vec2(17.1, 3.7);
    a *= 0.5;
  }
  if (octaves < 2) broad = s;
  return s;
}
`;

/**
 * The one wind: a steady breeze with slow swells and ripples, plus two gust fronts that travel
 * left to right (uGust0/uGust1: front, strength, width, -), plus the pointer pushing plants away.
 * Keep fieldU() and gustProfile() in step with app/scene/wind.ts.
 */
export const WIND = /* glsl */ `
uniform float uTime;
uniform float uWindScale;
uniform vec4 uGust0;
uniform vec4 uGust1;
uniform vec4 uPointer; // ground x, ground z, strength, radius factor

float fieldU(vec2 p) { return p.x / (abs(p.y) + 2.5); }

// squares are written out: pow() with a negative base is undefined in GLSL (NaN on Direct3D)
float sq(float x) { return x * x; }
float gustProfile(float du, float w) {
  float lead = exp(-sq(max(du, 0.0) / (w * 0.55)));
  float tail = exp(-sq(min(du, 0.0) / (w * 1.5)));
  float g = du > 0.0 ? lead : tail;
  return g - 0.22 * exp(-sq((du + w * 2.6) / (w * 0.9)));
}

float gustAt(vec2 p) {
  float u = fieldU(p);
  // an uneven front: the band wavers with depth instead of being a ruler-straight line
  float wob = 0.05 * sin(p.y * 0.31 + 1.7) + 0.035 * sin(p.y * 0.83 + 0.4) + 0.02 * sin(p.x * 0.6);
  float lag = 0.04 * log(abs(p.y) + 1.0);
  float a = uGust0.y * gustProfile(u + wob + lag - uGust0.x, uGust0.z);
  float b = uGust1.y * gustProfile(u + wob + lag - uGust1.x, uGust1.z);
  return a + b;
}

// Bend (radians) as a vector on the ground plane for a plant rooted at p; gust receives the
// local gust strength (used to brighten the grass where the band passes).
vec2 windBend(vec2 p, float seed, out float gust) {
  vec2 dir = vec2(0.985, -0.17);
  float t = uTime;
  float swell = 0.5 + 0.5 * sin(t * 0.33 + p.x * 0.045) * sin(t * 0.21 + p.y * 0.037 + 1.7);
  float breeze = 0.13 + 0.09 * swell;
  float ripple = 0.055 * sin(dot(p, vec2(0.85, 0.32)) - t * 2.4 + seed * 6.283)
               + 0.03 * sin(dot(p, vec2(1.9, -0.7)) - t * 3.6 + seed * 3.1);
  gust = gustAt(p) * uWindScale;
  float bend = (breeze + ripple) * uWindScale + gust * 0.66;
  vec2 v = dir * bend + vec2(-dir.y, dir.x) * 0.035 * sin(t * 1.9 + seed * 17.0) * uWindScale;
  vec2 d = p - uPointer.xy;
  float dist = length(d);
  float r = uPointer.w * (abs(p.y) * 0.1 + 0.35);
  v += (d / max(dist, 0.001)) * uPointer.z * 0.75 * exp(-(dist * dist) / (r * r));
  return v;
}
`;

/** A blade or stem as a circular arc of constant length, bent by `bend` (radians, on the ground). */
export const BLADE = /* glsl */ `
vec3 bladeSpine(vec3 root, float h, vec2 bend, float s, out vec3 tangent) {
  float theta = length(bend);
  vec2 dir = theta > 0.0001 ? bend / theta : vec2(1.0, 0.0);
  theta = min(theta, 1.45);
  float a = theta * s;
  float fwd = theta < 0.001 ? 0.0 : h * (1.0 - cos(a)) / theta;
  float up = theta < 0.001 ? h * s : h * sin(a) / theta;
  tangent = normalize(vec3(dir.x * sin(a), cos(a), dir.y * sin(a)));
  return root + vec3(dir.x * fwd, up, dir.y * fwd);
}
`;

/** Lighting uniforms for the meadow and the shared fog. */
export const LIGHT = /* glsl */ `
uniform vec3 uLightDir;
uniform vec3 uLight;
uniform vec3 uAmbient;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunIntensity;

vec3 applyFog(vec3 col, vec3 world) {
  vec3 d = world - cameraPosition;
  float dist = length(d);
  float f = 1.0 - exp(-pow(dist * uFogDensity * 0.0046, 1.35));
  // the haze glows warmer looking toward a low sun
  float toSun = pow(max(dot(d / dist, uSunDir), 0.0), 6.0) * uSunIntensity;
  vec3 fogCol = uFogColor + uSunColor * toSun * 0.35;
  return mix(col, fogCol, f);
}
`;

/** Final colour: soft highlight shoulder, softening (workspace), sRGB output, dithering. */
export const OUTPUT = /* glsl */ `
uniform float uExposure;
uniform float uSoften;
uniform vec3 uSoftenTo;

vec3 shoulder(vec3 c) {
  vec3 k = vec3(0.78);
  vec3 over = max(c - k, 0.0);
  return min(c, k) + (1.0 - k) * (1.0 - exp(-over / (1.0 - k)));
}
vec3 finishColor(vec3 c) {
  c *= uExposure;
  c = mix(c, uSoftenTo, uSoften * 0.16);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(c, vec3(l), uSoften * 0.1);
  return shoulder(max(c, 0.0));
}
`;

/** Appended at the end of every fragment shader's main(). */
export const OUTPUT_TAIL = /* glsl */ `
  #include <colorspace_fragment>
  gl_FragColor.rgb += (hash12(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0;
`;
