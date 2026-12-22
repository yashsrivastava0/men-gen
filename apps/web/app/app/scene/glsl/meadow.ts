import { BLADE, LIGHT, NOISE, OUTPUT, OUTPUT_TAIL, WIND } from "./common";

/**
 * Plants are laid out in a wedge in front of the camera: iPos.x (-1..1) is the position across
 * the wedge and iPos.y the distance, so the field always fills the view whatever the screen shape.
 */
const PLANT = /* glsl */ `
uniform float uWedge;
uniform float uWedgeMargin;
uniform float uFieldFar;
uniform float uCloudShadow;

void plantFrame(vec4 ip, vec4 ishape, float windGain, out vec3 root, out float h, out vec2 bend, out float gust) {
  float depth = ip.y;
#ifdef BOKEH
  // near the lens: placed by screen position (no margin), so they always frame the corners
  root = vec3(ip.x * depth * uWedge * 0.82, 0.0, -depth);
#else
  root = vec3(ip.x * (depth * uWedge + uWedgeMargin), 0.0, -depth);
#endif
  vec2 facing = vec2(cos(ip.z), sin(ip.z));
  float clump = 0.72 + 0.56 * smoothstep(-0.35, 0.35, gnoise(root.xz * 0.11 + 3.0));
  h = ishape.x * clump * (1.0 - 0.8 * smoothstep(uFieldFar * 0.6, uFieldFar, depth));
  bend = facing * ishape.z + windBend(root.xz, ip.w, gust) * (0.55 + 1.1 * h) * windGain;
}

// Soft shadows of clouds drifting across the field with the wind.
float cloudShade(vec2 p) {
  vec2 q = p * 0.017 + vec2(-uTime * 0.03, uTime * 0.005);
  return 1.0 - uCloudShadow * smoothstep(-0.02, 0.25, gnoise(q) * 0.75);
}
`;

export const GROUND_VERTEX = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

export const GROUND_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uCloudShadow;
uniform vec3 uGround;
uniform vec3 uGrassRoot;
uniform vec3 uGrassMid;
uniform vec3 uGrassTip;
uniform vec3 uSpeck[4];
uniform float uFlowerLight;
uniform float uPxAngle;
varying vec3 vWorld;
${NOISE}
${LIGHT}
${OUTPUT}
float cloudShade(vec2 p) {
  vec2 q = p * 0.017 + vec2(-uTime * 0.03, uTime * 0.005);
  return 1.0 - uCloudShadow * smoothstep(-0.02, 0.25, gnoise(q) * 0.75);
}
void main() {
  vec2 p = vWorld.xz;
  float dist = length(vWorld - cameraPosition);
  float far = smoothstep(5.0, 60.0, dist);
  vec3 carpet = mix(uGrassMid, uGrassTip, 0.3);
  vec3 col = mix(uGrassRoot * 1.3, mix(uGround, carpet, 0.55), far);
  col *= 0.84 + 0.3 * smoothstep(-0.4, 0.4, fbm(p * 0.045, 3));
  // flowers carry on into the distance as small specks
  float cell = 0.9;
  vec2 id = floor(p / cell);
  vec2 f = fract(p / cell);
  float h = hash12(id);
  float drift = smoothstep(-0.1, 0.35, gnoise(p * 0.06 + 9.0));
  float speck = 0.0;
  if (h < 0.55 * drift) {
    vec2 c = 0.25 + 0.5 * hash22(id + 2.3);
    float rad = max(0.07, uPxAngle * dist * 0.9) / cell;
    speck = (1.0 - smoothstep(rad * 0.6, rad, length(f - c))) * smoothstep(14.0, 40.0, dist);
  }
  int k = int(floor(hash12(id + 5.1) * 3.99));
  vec3 sc = k == 0 ? uSpeck[0] : k == 1 ? uSpeck[1] : k == 2 ? uSpeck[2] : uSpeck[3];
  col = mix(col, sc * uFlowerLight, speck * 0.85);
  float shade = cloudShade(p);
  col *= uAmbient * 0.6 + uLight * 0.8 * shade;
  col = applyFog(col, vWorld);
  gl_FragColor = vec4(finishColor(col), 1.0);
  ${OUTPUT_TAIL}
}
`;

/** Grass blades. With STEM defined: flower stems; with BOKEH: big, blurred plants near the lens. */
export const BLADE_VERTEX = /* glsl */ `
#define aBlade position.xy
attribute vec4 iPos;
attribute vec4 iShape;
uniform float uPxAngle;
uniform float uWindGain;
uniform float uBladeWidth;
varying float vS;
varying float vSide;
varying vec3 vNormal;
varying vec3 vWorld;
varying float vTint;
varying float vGust;
varying float vShade;
${NOISE}
${WIND}
${BLADE}
${PLANT}
void main() {
  vec3 root;
  float h;
  vec2 bend;
  float gust;
  plantFrame(iPos, iShape, uWindGain, root, h, bend, gust);
  vec3 tangent;
  vec3 spine = bladeSpine(root, h, bend, aBlade.x, tangent);
  vec2 facing = vec2(cos(iPos.z), sin(iPos.z));
  vec2 toCam = normalize(cameraPosition.xz - root.xz);
  vec2 f2 = normalize(mix(facing, toCam, 0.6));
  vec3 across = vec3(-f2.y, 0.0, f2.x);
  float dist = length(cameraPosition - spine);
#if defined(STEM) || defined(BOKEH)
  float w = max(iShape.y, uPxAngle * dist * 1.4);
#else
  float w = max(iShape.y * uBladeWidth, uPxAngle * dist * 1.4);
#endif
#ifdef STEM
  float prof = 1.0 - 0.35 * aBlade.x;
#else
  float prof = pow(max(1.0 - aBlade.x * aBlade.x, 0.0), 0.6);
#endif
#ifdef BOKEH
  prof = max(prof, 0.18) * 1.8;
#endif
  vec3 pos = spine + across * (aBlade.y * w * 0.5 * prof);
  vec3 n = normalize(cross(across, tangent));
  n = normalize(n + across * aBlade.y * 0.5);
  if (dot(n, cameraPosition - pos) < 0.0) n = -n;
  vS = aBlade.x;
  vSide = aBlade.y;
  vNormal = n;
  vWorld = pos;
  vTint = iShape.w;
  vGust = gust;
  vShade = cloudShade(root.xz);
  gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.0);
}
`;

export const BLADE_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform vec3 uGrassRoot;
uniform vec3 uGrassMid;
uniform vec3 uGrassTip;
uniform vec3 uGrassDry;
uniform float uTranslucency;
uniform float uNight;
varying float vS;
varying float vSide;
varying vec3 vNormal;
varying vec3 vWorld;
varying float vTint;
varying float vGust;
varying float vShade;
${NOISE}
${LIGHT}
${OUTPUT}
void main() {
  float s = vS;
  vec3 base = mix(uGrassRoot, uGrassMid, smoothstep(0.0, 0.55, s));
  base = mix(base, uGrassTip, smoothstep(0.4, 1.0, s) * (0.4 + 0.6 * vTint));
#ifdef STEM
  base = mix(uGrassRoot, uGrassMid * 1.1, smoothstep(0.0, 0.5, s));
#else
  float dry = smoothstep(0.86, 0.95, fract(vTint * 13.7));
  base = mix(base, uGrassDry * (0.5 + 0.5 * s), dry * 0.7);
#endif
  base *= 0.8 + 0.4 * fract(vTint * 7.31);
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorld);
  float diff = clamp(dot(N, uLightDir) * 0.55 + 0.45, 0.0, 1.0);
  float ao = mix(0.2, 1.0, smoothstep(0.0, 0.8, s));
  vec3 col = base * (uAmbient * 0.6 * ao + uLight * diff * ao * vShade);
  float back = pow(clamp(dot(-V, uLightDir), 0.0, 1.0), 3.0);
  col += base * uLight * back * uTranslucency * s * s * vShade * 2.4;
  col += uLight * pow(max(dot(reflect(-uLightDir, N), V), 0.0), 16.0) * 0.05 * s * vShade;
  col += mix(base, uGrassTip, 0.7) * max(vGust, 0.0) * 0.4 * s;
#ifdef BOKEH
  col *= 0.62;
  col = mix(col, vec3(dot(col, vec3(0.3, 0.55, 0.15))), 0.2);
  float core = 1.0 / 1.8;
  float side = abs(vSide);
  float alpha = 1.0 - smoothstep(core * 0.35, core * 1.9, side);
  alpha *= 1.0 - smoothstep(0.7, 1.0, s);
  gl_FragColor = vec4(finishColor(col), alpha * 0.92);
#else
  col = applyFog(col, vWorld);
  gl_FragColor = vec4(finishColor(col), 1.0);
#endif
  ${OUTPUT_TAIL}
}
`;

/** Flower heads: camera-facing quads at the stem tip, petals drawn per type in the fragment shader. */
export const HEAD_VERTEX = /* glsl */ `
#define aCorner position.xy
attribute vec4 iPos;
attribute vec4 iShape;
attribute vec4 iFlower;
uniform float uPxAngle;
uniform float uWindGain;
varying vec2 vUv;
varying float vType;
varying float vVariant;
varying vec3 vWorld;
varying float vShade;
varying float vFacing;
${NOISE}
${WIND}
${BLADE}
${PLANT}
void main() {
  vec3 root;
  float h;
  vec2 bend;
  float gust;
  plantFrame(iPos, iShape, uWindGain, root, h, bend, gust);
  vec3 tangent;
  vec3 tip = bladeSpine(root, h, bend, 1.0, tangent);
  vec3 toCam = normalize(cameraPosition - tip);
  vec3 hn = normalize(mix(tangent, toCam, iFlower.z));
  float facing = clamp(dot(hn, toCam), 0.0, 1.0);
  float squash = mix(0.3, 1.0, facing);
  float dist = length(cameraPosition - tip);
  float size = max(iFlower.y, uPxAngle * dist * 2.4);
  vec4 vc = viewMatrix * vec4(tip + tangent * size * 0.15, 1.0);
  vec3 hnView = (viewMatrix * vec4(hn, 0.0)).xyz;
  float ml = length(hnView.xy);
  vec2 minor = ml > 0.0001 ? hnView.xy / ml : vec2(0.0, 1.0);
  vec2 major = vec2(minor.y, -minor.x);
#ifdef BOKEH
  float grow = 1.5;
#else
  float grow = 1.0;
#endif
  vc.xy += (major * aCorner.x + minor * aCorner.y * squash) * size * grow;
  vUv = aCorner * grow;
  vType = iFlower.x;
  vVariant = iFlower.w;
  vWorld = tip;
  vShade = cloudShade(root.xz);
  vFacing = facing;
  gl_Position = projectionMatrix * vc;
}
`;

export const HEAD_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform vec3 uPetal[5];
uniform vec3 uCentre[5];
uniform float uFlowerLight;
uniform float uNight;
uniform float uTranslucency;
varying vec2 vUv;
varying float vType;
varying float vVariant;
varying vec3 vWorld;
varying float vShade;
varying float vFacing;
${NOISE}
${LIGHT}
${OUTPUT}

// One petal as an ellipse along its own axis; d < 0 inside (in units of the petal's half-width).
float petal(vec2 p, float n, float r0, float len, float halfW, float seed, float notch) {
  float a = atan(p.y, p.x);
  float sector = 6.2831853 / n;
  float idx = floor(a / sector + 0.5);
  float da = a - idx * sector + (hash12(vec2(idx, seed)) - 0.5) * sector * 0.25;
  float r = length(p);
  float l = len * (0.9 + 0.14 * hash12(vec2(seed, idx)));
  vec2 q = vec2(r * cos(da), r * sin(da));
  float c = (r0 + l) * 0.5;
  float A = (l - r0) * 0.5;
  float d = length(vec2((q.x - c) / A, q.y / halfW)) - 1.0;
  float along = clamp((q.x - r0) / (l - r0), 0.0, 1.0);
  d += notch * smoothstep(0.7, 1.0, along) * (0.5 + 0.5 * cos(q.y / halfW * 9.4));
  return d * halfW;
}

void main() {
  vec2 p = vUv;
  float r = length(p);
  int type = int(vType + 0.5);
  float rot = vVariant * 6.2831853;
  vec2 pr = mat2(cos(rot), -sin(rot), sin(rot), cos(rot)) * p;
  float d;
  float centreR;
  if (type == 0) {
    d = petal(pr, 17.0, 0.18, 0.97, 0.085, vVariant * 91.0, 0.0);
    centreR = 0.27;
  } else if (type == 1) {
    d = petal(pr, 5.0, 0.0, 0.95, 0.36, vVariant * 91.0, 0.0);
    centreR = 0.2;
  } else if (type == 4) {
    d = petal(pr, 8.0, 0.12, 0.98, 0.2, vVariant * 91.0, 0.45);
    centreR = 0.2;
  } else {
    d = petal(pr, 8.0, 0.08, 0.98, 0.24, vVariant * 91.0, 0.18);
    centreR = 0.18;
  }
  float shape = min(d, r - centreR);
#ifdef BOKEH
  float aa = 0.22;
#else
  float aa = fwidth(shape) * 0.9 + 0.004;
#endif
  float mask = 1.0 - smoothstep(-aa, aa, shape);
  if (mask < 0.02) discard;
  vec3 petalCol = type == 0 ? uPetal[0] : type == 1 ? uPetal[1] : type == 2 ? uPetal[2] : type == 3 ? uPetal[3] : uPetal[4];
  vec3 centreCol = type == 0 ? uCentre[0] : type == 1 ? uCentre[1] : type == 2 ? uCentre[2] : type == 3 ? uCentre[3] : uCentre[4];
  // petals are a little deeper in colour at their base, and catch light at the rim
  vec3 col = petalCol * mix(0.72, 1.06, smoothstep(centreR, 0.85, r));
  // a soft edge to every petal (overlaps read) and faint veins running out from the centre
  col *= mix(0.84, 1.0, smoothstep(0.0, 0.05, -d));
  col *= 0.95 + 0.05 * sin(atan(pr.y, pr.x) * 46.0 + r * 9.0);
  if (type == 1) col += vec3(0.25, 0.2, 0.05) * pow(max(1.0 - length(pr - vec2(-0.25, 0.3)) * 2.4, 0.0), 2.0);
  float inCentre = 1.0 - smoothstep(centreR - 0.03, centreR + 0.01, r);
  vec3 cc = centreCol * (0.75 + 0.35 * hash12(floor(pr * 22.0) + vVariant * 13.0));
  col = mix(col, cc, inCentre);
  vec3 V = normalize(cameraPosition - vWorld);
  float back = pow(clamp(dot(-V, uLightDir), 0.0, 1.0), 3.0);
  vec3 lit = col * (uAmbient * 0.62 + uLight * 0.8 * vShade) + col * uLight * back * uTranslucency * 0.7 * vShade;
  lit *= uFlowerLight * mix(0.8, 1.0, vFacing);
  // by moonlight colours fade; white petals still read
  lit = mix(lit, vec3(dot(lit, vec3(0.3, 0.55, 0.15))), uNight * 0.7);
#ifdef BOKEH
  lit *= 0.7;
  gl_FragColor = vec4(finishColor(lit), mask * 0.9);
#else
  lit = applyFog(lit, vWorld);
  gl_FragColor = vec4(finishColor(lit), mask);
#endif
  ${OUTPUT_TAIL}
}
`;
