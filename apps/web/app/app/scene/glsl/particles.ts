import { LIGHT, NOISE, OUTPUT, OUTPUT_TAIL } from "./common";

/** Camera-facing quads whose position, colour and turn are written by the CPU each frame. */
export const PARTICLE_VERTEX = /* glsl */ `
#define aCorner position.xy
attribute vec4 iP; // x, y, z, size (m)
attribute vec4 iC; // colour (linear), alpha
attribute vec4 iR; // turn (rad), squash (tumbling), -, -
varying vec2 vUv;
varying vec4 vColor;
varying vec3 vWorld;
void main() {
  vec4 vc = viewMatrix * vec4(iP.xyz, 1.0);
  float c = cos(iR.x);
  float s = sin(iR.x);
  vec2 k = vec2(aCorner.x * iR.y, aCorner.y);
  vc.xy += mat2(c, s, -s, c) * k * iP.w;
  vUv = aCorner;
  vColor = iC;
  vWorld = iP.xyz;
  gl_Position = projectionMatrix * vc;
}
`;

export const PETAL_FRAGMENT = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying vec4 vColor;
varying vec3 vWorld;
${NOISE}
${LIGHT}
${OUTPUT}
void main() {
  vec2 p = vUv;
  // a rounded petal, narrower toward its base
  float w = mix(0.38, 0.62, smoothstep(-1.0, 0.6, p.y));
  float d = length(vec2(p.x / w, p.y)) - 0.95;
  float aa = fwidth(d) + 0.02;
  float mask = (1.0 - smoothstep(-aa, aa, d)) * vColor.a;
  if (mask < 0.01) discard;
  vec3 V = normalize(cameraPosition - vWorld);
  float back = pow(clamp(dot(-V, uLightDir), 0.0, 1.0), 3.0);
  vec3 col = vColor.rgb * mix(0.85, 1.05, p.y * 0.5 + 0.5);
  col = col * (uAmbient * 0.7 + uLight * 0.85) + col * uLight * back * 0.5;
  col = applyFog(col, vWorld);
  gl_FragColor = vec4(finishColor(col), mask);
  ${OUTPUT_TAIL}
}
`;

export const FIREFLY_FRAGMENT = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying vec4 vColor;
varying vec3 vWorld;
${NOISE}
${OUTPUT}
void main() {
  float r2 = dot(vUv, vUv);
  float glow = exp(-r2 * 26.0) * 1.1 + exp(-r2 * 4.0) * 0.22;
  glow *= 1.0 - smoothstep(0.7, 1.0, r2);
  vec3 col = vColor.rgb * glow * vColor.a;
  gl_FragColor = vec4(shoulder(col), 1.0);
  ${OUTPUT_TAIL}
}
`;
