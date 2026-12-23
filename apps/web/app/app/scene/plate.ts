import {
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import type { Phase } from "~/lib/phase";
import type { SceneMode } from "~/state/ui";
import { type ReferenceManifest, referenceImageFor } from "./reference";
import type { MeadowScene, MeadowSceneOptions } from "./types";

/**
 * The "ChatGPT picture" background: the owner's reference meadow (imported by
 * scripts/import-reference.mjs into public/reference/) drawn as one plate, brought to life in
 * the shader: the meadow below the horizon sways in a wind that crosses left to right, the light
 * follows the time of day (a graded copy of the daylight picture, with stars at night, unless
 * the import found a picture for that light), the pointer moves it a little and the homepage
 * scroll walks into it. Same interface as the living meadow, so pages do not know which is on.
 */

/** Colour grade of a daylight picture for each light: tint, exposure, saturation, night (stars). */
export const PLATE_GRADES: Record<
  Phase,
  { tint: [number, number, number]; exposure: number; sat: number; night: number }
> = {
  day: { tint: [1, 1, 1], exposure: 1, sat: 1, night: 0 },
  dawn: { tint: [1.04, 0.92, 0.95], exposure: 0.94, sat: 0.88, night: 0 },
  golden: { tint: [1.14, 0.92, 0.7], exposure: 1.0, sat: 1.12, night: 0 },
  night: { tint: [0.42, 0.52, 0.92], exposure: 0.4, sat: 0.42, night: 1 },
};
const IDENTITY = PLATE_GRADES.day;

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uA;
uniform sampler2D uB;
uniform float uMix;
uniform vec2 uViewport;
uniform vec2 uImage;
uniform float uTime;
uniform float uWind;
uniform float uHorizon;   // from the top of the picture, 0..1
uniform float uZoom;
uniform vec2 uShift;
uniform vec2 uPointer;
uniform vec3 uTintA;
uniform vec3 uTintB;
uniform vec3 uGradeA;     // exposure, saturation, night
uniform vec3 uGradeB;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

vec2 coverUv(vec2 uv) {
  float va = uViewport.x / uViewport.y;
  float ia = uImage.x / uImage.y;
  vec2 s = va > ia ? vec2(1.0, ia / va) : vec2(va / ia, 1.0);
  return (uv - 0.5) * s / uZoom + 0.5 + uShift + uPointer * 0.008;
}

vec3 grade(vec3 c, vec3 tint, vec3 g, vec2 uv, vec3 original) {
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, g.y) * tint * g.x;
  if (g.z > 0.0) {
    // stars over the sky (above the horizon), not over bright clouds
    float fromTop = 1.0 - uv.y;
    float sky = 1.0 - smoothstep(uHorizon - 0.14, uHorizon - 0.03, fromTop);
    float cloud = smoothstep(0.72, 0.92, dot(original, vec3(0.2126, 0.7152, 0.0722)));
    vec2 cell = floor(uv * vec2(uImage.x, uImage.y) * 0.55);
    float star = step(0.9965, hash(cell));
    float twinkle = 0.65 + 0.35 * sin(uTime * 1.7 + hash(cell + 3.1) * 40.0);
    c += vec3(0.85, 0.9, 1.0) * star * twinkle * sky * (1.0 - cloud) * g.z;
  }
  return c;
}

void main() {
  vec2 uv = coverUv(vUv);
  float fromTop = 1.0 - uv.y;
  // the meadow sways: nothing above the horizon, more toward the bottom, a gust band moving right
  float below = smoothstep(uHorizon, uHorizon + 0.35, fromTop);
  float gust = smoothstep(0.35, 0.0, abs(fract(uv.x * 0.6 - uTime * 0.09) - 0.5));
  float sway = sin(uv.x * 46.0 + uTime * 1.6 + noise(uv * vec2(9.0, 3.0)) * 6.0) * 0.0011
             + (noise(vec2(uv.x * 14.0 - uTime * 0.8, uv.y * 30.0)) - 0.5) * 0.0024;
  uv.x += below * uWind * (sway * (1.0 + 1.6 * gust));
  uv = clamp(uv, vec2(0.001), vec2(0.999));
  vec3 a = texture2D(uA, uv).rgb;
  vec3 b = texture2D(uB, uv).rgb;
  vec3 ca = grade(a, uTintA, uGradeA, uv, a);
  vec3 cb = grade(b, uTintB, uGradeB, uv, b);
  gl_FragColor = vec4(mix(ca, cb, uMix), 1.0);
}`;

interface PlateFrame {
  wind: number;
  zoom: number;
  shiftY: number;
  fps: number;
}

const MODE_FRAME: Record<SceneMode, PlateFrame> = {
  hero: { wind: 1, zoom: 1.04, shiftY: 0, fps: 60 },
  composing: { wind: 1, zoom: 1.04, shiftY: 0, fps: 60 },
  workspace: { wind: 0.55, zoom: 1.06, shiftY: 0.02, fps: 30 },
  page: { wind: 0.7, zoom: 1.05, shiftY: 0.01, fps: 30 },
};

export function createPlateScene(
  options: MeadowSceneOptions,
  manifest: ReferenceManifest,
): MeadowScene | null {
  const { canvas } = options;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
    });
  } catch {
    return null;
  }
  if (!renderer.capabilities.isWebGL2) {
    renderer.dispose();
    return null;
  }
  renderer.outputColorSpace = SRGBColorSpace;

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const loader = new TextureLoader();
  const textures = new Map<string, Texture>();
  const load = (url: string): Promise<Texture> => {
    const known = textures.get(url);
    if (known) return Promise.resolve(known);
    return new Promise((resolve, reject) =>
      loader.load(
        url,
        (t) => {
          // no colour-space tag: the shader grades and writes the picture's own sRGB values,
          // so it looks exactly as imported (a tagged texture would be decoded to linear here
          // and never encoded back, because this material skips the output conversion)
          t.minFilter = LinearFilter;
          t.magFilter = LinearFilter;
          t.generateMipmaps = false;
          textures.set(url, t);
          resolve(t);
        },
        undefined,
        reject,
      ),
    );
  };

  const uniforms = {
    uA: { value: null as Texture | null },
    uB: { value: null as Texture | null },
    uMix: { value: 0 },
    uViewport: { value: new Vector2(1, 1) },
    uImage: { value: new Vector2(manifest.width, manifest.height) },
    uTime: { value: 0 },
    uWind: { value: 1 },
    uHorizon: { value: manifest.horizon },
    uZoom: { value: 1.04 },
    uShift: { value: new Vector2(0, 0) },
    uPointer: { value: new Vector2(0, 0) },
    uTintA: { value: new Vector3(1, 1, 1) },
    uTintB: { value: new Vector3(1, 1, 1) },
    uGradeA: { value: new Vector3(1, 1, 0) },
    uGradeB: { value: new Vector3(1, 1, 0) },
  };
  const material = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms,
    depthTest: false,
  });
  const geometry = new PlaneGeometry(2, 2);
  scene.add(new Mesh(geometry, material));

  let phase = options.phase;
  let mode = options.mode;
  let journey = 0;
  let paused = false;
  let disposed = false;
  let firstFrameSent = false;
  let raf = 0;
  let last = 0;
  let blendFrom = 0;
  const target = new Vector2(0, 0);
  const startedAt = performance.now();
  const still = options.reducedMotion;
  const clock = () =>
    options.freezeAt !== undefined ? options.freezeAt : (performance.now() - startedAt) / 1000;

  const gradeFor = (p: Phase) => (manifest.images[p] ? IDENTITY : PLATE_GRADES[p]);
  const applyGrade = (side: "A" | "B", p: Phase) => {
    const g = gradeFor(p);
    (side === "A" ? uniforms.uTintA : uniforms.uTintB).value.set(...g.tint);
    (side === "A" ? uniforms.uGradeA : uniforms.uGradeB).value.set(g.exposure, g.sat, g.night);
  };

  const showPhase = async (next: Phase, instant: boolean) => {
    const texture = await load(
      referenceImageFor(manifest, next, window.innerWidth * Math.min(2, window.devicePixelRatio)),
    );
    if (disposed) return;
    if (instant || !uniforms.uA.value) {
      uniforms.uA.value = texture;
      uniforms.uB.value = texture;
      applyGrade("A", next);
      applyGrade("B", next);
      uniforms.uMix.value = 0;
    } else {
      // blend from what is on screen now to the new light over 2.5 s
      uniforms.uA.value = uniforms.uMix.value > 0.5 ? uniforms.uB.value : uniforms.uA.value;
      uniforms.uTintA.value.copy(uniforms.uMix.value > 0.5 ? uniforms.uTintB.value : uniforms.uTintA.value);
      uniforms.uGradeA.value.copy(
        uniforms.uMix.value > 0.5 ? uniforms.uGradeB.value : uniforms.uGradeA.value,
      );
      uniforms.uB.value = texture;
      applyGrade("B", next);
      uniforms.uMix.value = 0;
      blendFrom = performance.now();
    }
    draw(true);
  };

  const frame = () => MODE_FRAME[mode];

  const draw = (force = false) => {
    if (disposed || !uniforms.uA.value) return;
    const now = performance.now();
    if (!force && now - last < 1000 / frame().fps - 4) return;
    last = now;
    const f = frame();
    uniforms.uTime.value = clock();
    uniforms.uWind.value += (f.wind - uniforms.uWind.value) * 0.08;
    const j = still ? 0 : journey;
    const zoomTarget = f.zoom + j * 0.14;
    uniforms.uZoom.value += (zoomTarget - uniforms.uZoom.value) * (still ? 1 : 0.08);
    const shiftTarget = f.shiftY + j * 0.06;
    uniforms.uShift.value.y += (shiftTarget - uniforms.uShift.value.y) * (still ? 1 : 0.08);
    if (!still) uniforms.uPointer.value.lerp(target, 0.06);
    if (blendFrom > 0) {
      const t = Math.min(1, (now - blendFrom) / 2500);
      uniforms.uMix.value = t * t * (3 - 2 * t);
      if (t >= 1) blendFrom = 0;
    }
    renderer.render(scene, camera);
    if (!firstFrameSent) {
      firstFrameSent = true;
      options.onFirstFrame?.();
    }
  };

  const loop = () => {
    raf = 0;
    if (disposed || paused) return;
    draw();
    if (!still) raf = requestAnimationFrame(loop);
  };
  const start = () => {
    if (!raf && !disposed && !paused && !still) raf = requestAnimationFrame(loop);
  };

  const onLost = (e: Event) => {
    e.preventDefault();
    paused = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);

  void showPhase(phase, true).then(start);

  return {
    get quality() {
      return "high" as const;
    },
    setPhase(next) {
      if (next === phase) return;
      phase = next;
      void showPhase(next, still);
    },
    setMode(next) {
      mode = next;
      if (still) draw(true);
    },
    setJourney(progress) {
      journey = progress;
    },
    setPointer(x, y) {
      target.set(x ?? 0, y ?? 0);
    },
    setPaused(next) {
      paused = next;
      if (!next) start();
    },
    wake() {},
    setFocused() {},
    resize(width, height) {
      renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
      renderer.setSize(width, height, false);
      uniforms.uViewport.value.set(width, height);
      draw(true);
    },
    dispose() {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      canvas.removeEventListener("webglcontextlost", onLost);
      for (const t of textures.values()) t.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
