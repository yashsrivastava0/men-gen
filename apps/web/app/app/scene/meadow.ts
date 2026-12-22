import {
  AdditiveBlending,
  BufferGeometry,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  FloatType,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Mesh,
  NearestFilter,
  NormalBlending,
  PerspectiveCamera,
  PlaneGeometry,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  type Texture,
  Uint16BufferAttribute,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import type { Phase } from "~/lib/phase";
import type { SceneMode } from "~/state/ui";
import { buildClouds, CLOUD_TILE_H, CLOUD_TILE_W, MAX_CLOUDS, MAX_PUFFS } from "./clouds";
import { FIREFLY_GLOW, FLOWER_CENTRES, FLOWER_PETALS, FLOWER_SPECKS, PETAL_COLOURS } from "./colours";
import {
  buildBlades,
  buildFlowers,
  buildForeground,
  FIELD_FAR,
  type FlowerBuffers,
  type PlantBuffers,
  subset,
} from "./field";
import {
  BLADE_FRAGMENT,
  BLADE_VERTEX,
  GROUND_FRAGMENT,
  GROUND_VERTEX,
  HEAD_FRAGMENT,
  HEAD_VERTEX,
} from "./glsl/meadow";
import { FIREFLY_FRAGMENT, PARTICLE_VERTEX, PETAL_FRAGMENT } from "./glsl/particles";
import { CLOUD_BAKE_FRAGMENT, SKY_FRAGMENT, SKY_VERTEX } from "./glsl/sky";
import { fireflyAt, petalAt } from "./life";
import { frameDue, frameInterval, pacedPixelRatio } from "./pace";
import { directionFromAngles, type Palette, PaletteBlender, type RGB } from "./palette";
import { STILL_TIME } from "./poster";
import {
  AUTO_SAMPLE_FRAMES,
  AUTO_WARMUP_FRAMES,
  initialTier,
  lowerTier,
  pixelRatioFor,
  shouldStepDown,
  TIERS,
  type Tier,
} from "./quality";
import {
  approach,
  FRAMINGS,
  type Framing,
  journeyOffsets,
  pitchForHorizon,
  stillFraming,
  verticalFov,
} from "./rig";
import type { MeadowScene, MeadowSceneOptions } from "./types";
import { activeGusts } from "./wind";

const DEG = Math.PI / 180;
/** Cloud drift, radians of azimuth per second (a cloud crosses a wide screen in a few minutes). */
const CLOUD_DRIFT = 0.0024;
const DYNAMIC_DRAW = 35048;

const v3 = (c: RGB, out = new Vector3()) => out.set(c[0], c[1], c[2]);

/** Template for one blade: two vertices per level along its length and one at the tip. */
function bladeTemplate(segments: number): BufferGeometry {
  const pos: number[] = [];
  for (let k = 0; k < segments; k++) {
    const s = k / segments;
    pos.push(s, -1, 0, s, 1, 0);
  }
  pos.push(1, 0, 0);
  const idx: number[] = [];
  for (let k = 0; k < segments - 1; k++) {
    const a = 2 * k;
    idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  const last = 2 * (segments - 1);
  idx.push(last, last + 1, last + 2);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setIndex(new Uint16BufferAttribute(idx, 1));
  return g;
}

const quadPositions = () => new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3);
const QUAD_INDEX = [0, 1, 2, 0, 2, 3];

function plantGeometry(template: BufferGeometry, plants: PlantBuffers): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  g.setAttribute("position", template.getAttribute("position"));
  g.setIndex(template.getIndex());
  g.setAttribute("iPos", new InstancedBufferAttribute(plants.pos, 4));
  g.setAttribute("iShape", new InstancedBufferAttribute(plants.shape, 4));
  g.instanceCount = plants.count;
  return g;
}

function headGeometry(flowers: FlowerBuffers, stems: InstancedBufferGeometry): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  g.setAttribute("position", quadPositions());
  g.setIndex(QUAD_INDEX);
  // share the stems' instance data, so a head always sits on its own stem's tip
  g.setAttribute("iPos", stems.getAttribute("iPos"));
  g.setAttribute("iShape", stems.getAttribute("iShape"));
  g.setAttribute("iFlower", new InstancedBufferAttribute(flowers.flower, 4));
  g.instanceCount = flowers.count;
  return g;
}

interface ParticleSet {
  mesh: Mesh;
  p: InstancedBufferAttribute;
  c: InstancedBufferAttribute;
  r: InstancedBufferAttribute;
  count: number;
}

function particleSet(count: number, material: ShaderMaterial): ParticleSet {
  const g = new InstancedBufferGeometry();
  g.setAttribute("position", quadPositions());
  g.setIndex(QUAD_INDEX);
  const make = () => {
    const a = new InstancedBufferAttribute(new Float32Array(Math.max(1, count) * 4), 4);
    a.setUsage(DYNAMIC_DRAW);
    return a;
  };
  const p = make();
  const c = make();
  const r = make();
  g.setAttribute("iP", p);
  g.setAttribute("iC", c);
  g.setAttribute("iR", r);
  g.instanceCount = count;
  const mesh = new Mesh(g, material);
  mesh.frustumCulled = false;
  return { mesh, p, c, r, count };
}

function puffTexture(data: Float32Array): DataTexture {
  const t = new DataTexture(data, MAX_PUFFS, 1, RGBAFormat, FloatType);
  t.minFilter = NearestFilter;
  t.magFilter = NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

function makeUniforms(cloudSdf: Texture) {
  const clouds = buildClouds();
  const vec = () => ({ value: new Vector3() });
  return {
    uTime: { value: 0 },
    uWindScale: { value: 1 },
    uWindGain: { value: 1 },
    uBladeWidth: { value: 1 },
    uGust0: { value: new Vector4() },
    uGust1: { value: new Vector4() },
    uPointer: { value: new Vector4(0, 50, 0, 1) },
    uWedge: { value: 1 },
    uWedgeMargin: { value: 1.2 },
    uFieldFar: { value: FIELD_FAR },
    uPxAngle: { value: 0.0007 },
    uDpr: { value: 1 },
    uCamRight: vec(),
    uCamUp: vec(),
    uCamFwd: vec(),
    uTanHalf: { value: new Vector2(1, 1) },
    uZenith: vec(),
    uUpper: vec(),
    uHorizon: vec(),
    uBand: vec(),
    uHaze: vec(),
    uGlow: vec(),
    uSunDir: vec(),
    uSunColor: vec(),
    uSunIntensity: { value: 0 },
    uMoonDir: vec(),
    uMoonColor: vec(),
    uMoonIntensity: { value: 0 },
    uStars: { value: 0 },
    uNight: { value: 0 },
    uCloudLit: vec(),
    uCloudShade: vec(),
    uCloudBase: vec(),
    uCloudRim: vec(),
    uCloudOpacity: { value: 1 },
    uCloudLight: vec(),
    uCloudShift: { value: 0 },
    uClouds: { value: clouds.clouds },
    uCloudInfo: { value: clouds.info },
    uPuffTex: { value: puffTexture(clouds.puffs) },
    uCloudSdf: { value: cloudSdf },
    uCloudCount: { value: Math.min(clouds.count, MAX_CLOUDS) },
    uOctaves: { value: 4 },
    uMountain: vec(),
    uHill: vec(),
    uTrees: vec(),
    uTreesLit: vec(),
    uFarGround: vec(),
    uGround: vec(),
    uGrassRoot: vec(),
    uGrassMid: vec(),
    uGrassTip: vec(),
    uGrassDry: vec(),
    uAmbient: vec(),
    uLight: vec(),
    uLightDir: vec(),
    uTranslucency: { value: 0.5 },
    uFlowerLight: { value: 1 },
    uCloudShadow: { value: 0 },
    uFogColor: vec(),
    uFogDensity: { value: 1 },
    uExposure: { value: 1 },
    uSoften: { value: 0 },
    uSoftenTo: vec(),
    uSpeck: { value: FLOWER_SPECKS.map((c) => v3(c)) },
    uPetal: { value: FLOWER_PETALS.map((c) => v3(c)) },
    uCentre: { value: FLOWER_CENTRES.map((c) => v3(c)) },
  };
}

type Uniforms = ReturnType<typeof makeUniforms>;

/** Exposed on window.__meadow when the address has ?scene-debug=1 (screenshots, timing). */
interface Debug {
  scene: MeadowScene;
  /** Render time per frame, ms, measured with a GPU sync (debug only). */
  frameMs: number[];
  /** Time between drawn frames, ms. */
  intervalMs: number[];
  /** Wait for the GPU after every frame to fill frameMs (true by default; false for page timing). */
  sync: boolean;
  /** Frames drawn since the scene started. */
  draws: number;
  /** The pace in force: ms between drawn frames (0 = every display frame) and why. */
  pace: () => {
    intervalMs: number;
    settling: boolean;
    idleSeconds: number;
    focused: boolean;
    pixelRatio: number;
  };
  tier: () => Tier;
  /** Hide or show a layer by name (sky, ground, blades, stems, heads, near, petals, fireflies). */
  show: (name: string, visible: boolean) => void;
  /** Draw n frames back to back, then wait for the GPU once: milliseconds per frame. */
  bench: (n: number) => number;
  setTier: (tier: Tier) => void;
}

type MaterialExtras = Partial<
  Pick<
    ShaderMaterial,
    "transparent" | "depthWrite" | "depthTest" | "blending" | "alphaToCoverage" | "defines" | "side"
  >
>;

class Meadow implements MeadowScene {
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(40, 16 / 9, 0.1, 1300);
  private readonly u: Uniforms;
  private readonly blender: PaletteBlender;
  private readonly reducedMotion: boolean;
  private readonly freezeAt: number | undefined;
  private readonly onFirstFrame: (() => void) | undefined;
  private readonly requested: MeadowSceneOptions["quality"];
  private readonly scratch = new Vector3();
  private readonly cloudTarget = new WebGLRenderTarget(CLOUD_TILE_W, CLOUD_TILE_H * MAX_CLOUDS, {
    type: HalfFloatType,
    format: RGBAFormat,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
  });
  private readonly bakeScene = new Scene();
  private layout: {
    blades: PlantBuffers;
    flowers: FlowerBuffers;
    near: { blades: PlantBuffers; flowers: FlowerBuffers };
  } | null = null;
  private bakeCloudsOk = false;

  private tier: Tier;
  private readonly materials: ShaderMaterial[] = [];
  private tierMeshes: Mesh[] = [];
  private petals: ParticleSet | null = null;
  private fireflies: ParticleSet | null = null;
  private readonly staticGeometries: BufferGeometry[] = [];
  private readonly mats: Record<
    "blade" | "stem" | "head" | "bokehBlade" | "bokehHead" | "petal" | "firefly",
    ShaderMaterial
  >;

  private width = 1;
  private height = 1;
  private mode: SceneMode;
  private readonly framing: Framing;
  private journeyTarget = 0;
  private journey = 0;
  private pointerTarget: [number, number] | null = null;
  private pointerNdc: [number, number] = [0, -0.5];
  private pointerStrength = 0;
  private pointerMovedAt = -1e9;
  private readonly parallax: [number, number] = [0, 0];
  private time = 0;
  private cloudShift = 0;
  private wall = 0;

  private raf = 0;
  private timer = 0;
  private last = -1;
  private paused = false;
  private focused = typeof document === "undefined" || document.hasFocus();
  /** performance.now() of the last pointer, key, scroll or touch input. */
  private lastInput = performance.now();
  /** The page kind changed: set the paced pixel ratio before the next frame is drawn. */
  private pixelRatioDirty = false;
  /** The pace the auto-quality samples were taken at (ms between frames, 0 = full rate). */
  private samplingPace = 0;
  private disposed = false;
  private ready = false;
  private lost = false;
  private frames = 0;
  private firstDone = false;
  private sampling: number[] = [];
  private steps = 0;
  /** The frame count when the current tier was built (its first frames are not judged). */
  private tierFrame = 0;
  private readonly debug: Debug | null = null;
  private readonly cleanups: Array<() => void> = [];

  constructor(options: MeadowSceneOptions, gl: WebGL2RenderingContext) {
    this.canvas = options.canvas;
    this.gl = gl;
    this.reducedMotion = options.reducedMotion;
    this.freezeAt = options.freezeAt;
    this.onFirstFrame = options.onFirstFrame;
    this.requested = options.quality;
    this.mode = options.mode;
    this.framing = options.reducedMotion ? stillFraming(options.mode) : { ...FRAMINGS[options.mode] };
    this.blender = new PaletteBlender(options.phase);
    this.tier = initialTier(options.quality, {
      coarsePointer: window.matchMedia?.("(pointer: coarse)").matches ?? false,
      cores: navigator.hardwareConcurrency ?? 0,
      memoryGb: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    });
    // the clock starts at the posters' moment, so the first live frame (and the reduced-motion
    // still) shows the same clouds, wind and petals as the poster it fades in over
    this.time = this.freezeAt ?? STILL_TIME;
    this.cloudShift = this.time * CLOUD_DRIFT;

    this.renderer = new WebGLRenderer({
      canvas: this.canvas,
      context: gl,
      antialias: true,
      alpha: false,
      depth: true,
      stencil: false,
      powerPreference: "high-performance",
    });
    this.renderer.setClearColor(0x000000, 1);
    this.camera.rotation.order = "YXZ";

    this.u = makeUniforms(this.cloudTarget.texture);
    this.applyPalette(this.blender.current);

    // sky: one triangle over the whole screen
    const skyGeo = new BufferGeometry();
    skyGeo.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.staticGeometries.push(skyGeo);
    // Clouds are baked into a half-float texture when the GPU can render to one; otherwise the
    // sky shader loops over the puffs itself (slower, same picture).
    const ext = this.renderer.extensions;
    this.bakeCloudsOk = ext.has("EXT_color_buffer_float") || ext.has("EXT_color_buffer_half_float");
    const sky = new Mesh(
      skyGeo,
      this.material(SKY_VERTEX, SKY_FRAGMENT, {
        depthWrite: false,
        defines: this.bakeCloudsOk ? {} : { CLOUD_LOOP: "" },
      }),
    );
    sky.frustumCulled = false;
    // after the opaque meadow: the depth test skips every pixel the meadow already covers
    sky.renderOrder = 8;
    if (this.bakeCloudsOk) {
      const bake = new Mesh(
        skyGeo,
        this.material(SKY_VERTEX, CLOUD_BAKE_FRAGMENT, { depthTest: false, depthWrite: false }),
      );
      bake.frustumCulled = false;
      this.bakeScene.add(bake);
      this.bakeClouds();
    }
    sky.name = "sky";
    this.scene.add(sky);

    // ground: the meadow floor out to the haze
    const groundGeo = new PlaneGeometry(2600, 1160, 1, 1);
    groundGeo.rotateX(-Math.PI / 2);
    groundGeo.translate(0, 0, -565);
    this.staticGeometries.push(groundGeo);
    const ground = new Mesh(groundGeo, this.material(GROUND_VERTEX, GROUND_FRAGMENT));
    ground.frustumCulled = false;
    // after the grass, so the depth test skips the ground the blades already hide
    ground.renderOrder = 6;
    ground.name = "ground";
    this.scene.add(ground);

    this.mats = {
      blade: this.material(BLADE_VERTEX, BLADE_FRAGMENT, { side: DoubleSide }),
      stem: this.material(BLADE_VERTEX, BLADE_FRAGMENT, { defines: { STEM: "" }, side: DoubleSide }),
      head: this.material(HEAD_VERTEX, HEAD_FRAGMENT, { alphaToCoverage: true, side: DoubleSide }),
      bokehBlade: this.material(BLADE_VERTEX, BLADE_FRAGMENT, {
        defines: { BOKEH: "" },
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
      }),
      bokehHead: this.material(HEAD_VERTEX, HEAD_FRAGMENT, {
        defines: { BOKEH: "" },
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
      }),
      petal: this.material(PARTICLE_VERTEX, PETAL_FRAGMENT, {
        transparent: true,
        depthWrite: false,
        blending: NormalBlending,
        side: DoubleSide,
      }),
      firefly: this.material(PARTICLE_VERTEX, FIREFLY_FRAGMENT, {
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
      }),
    };
    this.buildTier();

    const onLost = (e: Event) => {
      e.preventDefault();
      this.lost = true;
      this.stop();
      this.canvas.style.visibility = "hidden";
    };
    const onRestored = () => {
      this.lost = false;
      if (this.bakeCloudsOk) this.bakeClouds();
      this.canvas.style.visibility = "";
      this.requestFrame();
    };
    this.canvas.addEventListener("webglcontextlost", onLost);
    this.canvas.addEventListener("webglcontextrestored", onRestored);
    this.cleanups.push(() => {
      this.canvas.removeEventListener("webglcontextlost", onLost);
      this.canvas.removeEventListener("webglcontextrestored", onRestored);
    });

    if (new URLSearchParams(window.location.search).get("scene-debug")) {
      this.debug = {
        scene: this,
        frameMs: [],
        intervalMs: [],
        sync: true,
        draws: 0,
        pace: () => ({
          intervalMs: this.paceInterval(),
          settling: this.settling(),
          idleSeconds: (performance.now() - this.lastInput) / 1000,
          focused: this.focused,
          pixelRatio: this.renderer.getPixelRatio(),
        }),
        tier: () => this.tier,
        show: (name: string, visible: boolean) => {
          for (const o of this.scene.children) if (o.name === name) o.visible = visible;
        },
        bench: (n: number) => {
          const px = new Uint8Array(4);
          this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, px);
          const t0 = performance.now();
          for (let i = 0; i < n; i++) this.renderer.render(this.scene, this.camera);
          this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, px);
          return (performance.now() - t0) / n;
        },
        setTier: (t: Tier) => this.setTier(t),
      };
      (window as unknown as { __meadow?: Debug }).__meadow = this.debug;
    }
  }

  get quality(): Tier {
    return this.tier;
  }

  /** Compile the programs off the main thread where the browser allows it, then draw. */
  start(): void {
    this.updateCamera(0);
    this.renderer
      .compileAsync(this.scene, this.camera)
      .catch(() => undefined)
      .then(() => {
        if (this.disposed) return;
        this.ready = true;
        this.requestFrame();
      });
  }

  // ---- MeadowScene ------------------------------------------------------------------------

  setPhase(phase: Phase): void {
    this.blender.set(phase, this.reducedMotion);
    this.applyPalette(this.blender.current);
    this.requestFrame();
  }

  setMode(mode: SceneMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    this.pixelRatioDirty = true;
    if (this.reducedMotion) Object.assign(this.framing, stillFraming(mode));
    this.requestFrame();
  }

  setJourney(progress: number): void {
    // reduced motion: the camera does not follow the scroll (scroll-linked movement is exactly
    // what that setting asks to stop); the still stays the poster's
    if (this.reducedMotion) return;
    this.journeyTarget = Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0));
    this.requestFrame();
  }

  setPointer(x: number | null, y: number | null): void {
    if (this.reducedMotion) return;
    if (x === null || y === null) {
      this.pointerTarget = null;
      return;
    }
    this.pointerTarget = [Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y))];
    this.pointerMovedAt = this.wall;
    this.wake();
  }

  setPaused(paused: boolean): void {
    if (paused === this.paused) return;
    this.paused = paused;
    if (paused) this.stop();
    else {
      this.last = -1;
      this.sampling = [];
      this.requestFrame();
    }
  }

  wake(): void {
    // the next frame (at most one idle frame away) picks up the active pace
    this.lastInput = performance.now();
  }

  setFocused(focused: boolean): void {
    if (focused === this.focused) return;
    this.focused = focused;
    if (focused) this.wake();
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, Math.round(width));
    this.height = Math.max(1, Math.round(height));
    this.applyPixelRatio(true);
    this.updateCamera(0);
    this.requestFrame();
  }

  /**
   * The tier's pixel ratio, lowered on pages whose big panels blur the meadow anyway. A resize
   * always sets the drawing buffer; a change of page kind only when the ratio really changes.
   */
  private applyPixelRatio(sizeChanged = false): void {
    const dpr = window.devicePixelRatio || 1;
    const ratio = pacedPixelRatio(pixelRatioFor(this.tier, dpr), this.mode, dpr);
    this.pixelRatioDirty = false;
    if (!sizeChanged && Math.abs(ratio - this.renderer.getPixelRatio()) < 0.01) return;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(this.width, this.height, false);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    for (const off of this.cleanups) off();
    this.disposeTier();
    for (const g of this.staticGeometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.u.uPuffTex.value.dispose();
    this.cloudTarget.dispose();
    this.renderer.dispose();
    const w = window as unknown as { __meadow?: Debug };
    if (this.debug && w.__meadow === this.debug) w.__meadow = undefined;
  }

  // ---- building ---------------------------------------------------------------------------

  private bakeClouds(): void {
    this.renderer.setRenderTarget(this.cloudTarget);
    this.renderer.render(this.bakeScene, this.camera);
    this.renderer.setRenderTarget(null);
  }

  private material(vertexShader: string, fragmentShader: string, extra: MaterialExtras = {}): ShaderMaterial {
    const m = new ShaderMaterial({ vertexShader, fragmentShader, uniforms: this.u, ...extra });
    this.materials.push(m);
    return m;
  }

  private buildTier(): void {
    const t = TIERS[this.tier];
    this.u.uOctaves.value = t.cloudOctaves;
    this.u.uBladeWidth.value = t.bladeWidth;
    const add = (mesh: Mesh, order: number, name = "") => {
      mesh.frustumCulled = false;
      mesh.name = name;
      mesh.renderOrder = order;
      this.scene.add(mesh);
      this.tierMeshes.push(mesh);
    };
    const template = bladeTemplate(t.bladeSegments);
    const stemTemplate = bladeTemplate(Math.max(3, t.bladeSegments - 1));
    // lower tiers are thinned copies of the high layout, so a step down only removes plants
    this.layout ??= {
      blades: buildBlades(TIERS.high.blades),
      flowers: buildFlowers(TIERS.high.flowers),
      near: buildForeground(TIERS.high.foreground),
    };
    const full = this.layout;
    add(new Mesh(plantGeometry(template, subset(full.blades, t.blades)), this.mats.blade), 1, "blades");
    const flowers = subset(full.flowers, t.flowers);
    const stems = plantGeometry(stemTemplate, flowers);
    add(new Mesh(stems, this.mats.stem), 2, "stems");
    add(new Mesh(headGeometry(flowers, stems), this.mats.head), 3, "heads");
    const nearShare = t.foreground / TIERS.high.foreground;
    const fg = {
      blades: subset(full.near.blades, full.near.blades.count * nearShare),
      flowers: subset(full.near.flowers, Math.max(2, full.near.flowers.count * nearShare)),
    };
    add(new Mesh(plantGeometry(template, fg.blades), this.mats.bokehBlade), 20, "near");
    const fgStems = plantGeometry(stemTemplate, fg.flowers);
    add(new Mesh(fgStems, this.mats.bokehBlade), 21, "near");
    add(new Mesh(headGeometry(fg.flowers, fgStems), this.mats.bokehHead), 22, "near");
    this.petals = particleSet(t.petals, this.mats.petal);
    add(this.petals.mesh, 14, "petals");
    this.fireflies = particleSet(t.fireflies, this.mats.firefly);
    add(this.fireflies.mesh, 15, "fireflies");
  }

  private disposeTier(): void {
    for (const m of this.tierMeshes) {
      this.scene.remove(m);
      m.geometry.dispose();
    }
    this.tierMeshes = [];
    this.petals = null;
    this.fireflies = null;
  }

  private setTier(tier: Tier): void {
    if (tier === this.tier || this.disposed) return;
    this.tier = tier;
    this.tierFrame = this.frames;
    this.disposeTier();
    this.buildTier();
    this.resize(this.width, this.height);
  }

  // ---- per frame --------------------------------------------------------------------------

  private applyPalette(p: Palette): void {
    const u = this.u;
    const set = (name: keyof Uniforms, c: RGB) => {
      const target = u[name].value;
      if (target instanceof Vector3) v3(c, target);
    };
    set("uZenith", p.zenith);
    set("uUpper", p.upper);
    set("uHorizon", p.horizon);
    set("uBand", p.band);
    set("uHaze", p.haze);
    set("uGlow", p.glow);
    set("uSunColor", p.sun);
    set("uMoonColor", p.moon);
    set("uCloudLit", p.cloudLit);
    set("uCloudShade", p.cloudShade);
    set("uCloudBase", p.cloudBase);
    set("uCloudRim", p.cloudRim);
    set("uMountain", p.mountain);
    set("uHill", p.hill);
    set("uTrees", p.trees);
    set("uTreesLit", p.treesLit);
    set("uGround", p.ground);
    set("uGrassRoot", p.grassRoot);
    set("uGrassMid", p.grassMid);
    set("uGrassTip", p.grassTip);
    set("uGrassDry", p.grassDry);
    set("uAmbient", p.ambient);
    set("uLight", p.light);
    const mixFog = (i: 0 | 1 | 2) => p.horizon[i] * 0.3 + p.haze[i] * 0.7;
    const fog: RGB = [mixFog(0), mixFog(1), mixFog(2)];
    set("uFogColor", fog);
    set("uFarGround", fog);
    set("uSoftenTo", p.haze);
    (u.uSunDir.value as Vector3).set(...directionFromAngles(p.sunAz, p.sunEl));
    (u.uMoonDir.value as Vector3).set(...directionFromAngles(p.moonAz, p.moonEl));
    (u.uLightDir.value as Vector3).set(...directionFromAngles(p.lightAz, Math.max(p.lightEl, 4 * DEG)));
    (u.uCloudLight.value as Vector3).set(p.cloudLightX, p.cloudLightY, p.cloudLightZ).normalize();
    u.uSunIntensity.value = p.sunIntensity;
    u.uMoonIntensity.value = p.moonIntensity;
    u.uStars.value = p.stars;
    u.uNight.value = p.night;
    u.uCloudOpacity.value = p.cloudOpacity;
    u.uTranslucency.value = p.translucency;
    u.uFlowerLight.value = p.flowerLight;
    u.uCloudShadow.value = p.cloudShadow;
    u.uFogDensity.value = p.fogDensity;
    u.uExposure.value = p.exposure;
  }

  private updateCamera(dt: number): void {
    const target = this.target();
    const f = this.framing;
    const tau = this.reducedMotion ? 0 : 1.1;
    for (const key of Object.keys(target) as (keyof Framing)[])
      f[key] = approach(f[key], target[key], dt, tau);
    this.journey = approach(this.journey, this.journeyTarget, dt, this.reducedMotion ? 0 : 0.45);

    // pointer parallax: the near meadow shifts 1 to 2 % of the screen, the sky hardly at all
    const pt = this.pointerTarget ?? [0, 0];
    this.parallax[0] = approach(this.parallax[0], pt[0], dt, 0.9);
    this.parallax[1] = approach(this.parallax[1], pt[1], dt, 0.9);

    const aspect = this.width / this.height;
    const vfov = verticalFov(aspect);
    const j = journeyOffsets(this.journey);
    const pitch = pitchForHorizon(f.horizon + j.horizon, vfov);
    const cam = this.camera;
    cam.position.set(f.x + this.parallax[0] * 0.09, f.height - j.down + this.parallax[1] * 0.035, -j.forward);
    cam.rotation.set(pitch + this.parallax[1] * 0.002, f.yaw * DEG - this.parallax[0] * 0.004, 0);
    if (cam.fov !== vfov || cam.aspect !== aspect) {
      cam.fov = vfov;
      cam.aspect = aspect;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();

    const u = this.u;
    const e = cam.matrixWorld.elements;
    (u.uCamRight.value as Vector3).set(e[0] ?? 1, e[1] ?? 0, e[2] ?? 0);
    (u.uCamUp.value as Vector3).set(e[4] ?? 0, e[5] ?? 1, e[6] ?? 0);
    (u.uCamFwd.value as Vector3).set(-(e[8] ?? 0), -(e[9] ?? 0), -(e[10] ?? 1));
    const tanV = Math.tan((vfov * DEG) / 2);
    (u.uTanHalf.value as Vector2).set(tanV * aspect, tanV);
    const ratio = this.renderer.getPixelRatio();
    u.uPxAngle.value = (vfov * DEG) / Math.max(1, this.height * ratio);
    u.uDpr.value = ratio;
    const halfH = Math.atan(tanV * aspect);
    u.uWedge.value = Math.tan(Math.min(halfH + 8 * DEG, 80 * DEG));
    u.uWindScale.value = f.wind;
    u.uSoften.value = f.soften;
  }

  private updatePointer(dt: number): void {
    const idle = this.wall - this.pointerMovedAt;
    const want = this.pointerTarget ? (idle < 1.6 ? 1 : 0.35) : 0;
    this.pointerStrength = approach(this.pointerStrength, want, dt, 0.35);
    if (this.pointerTarget) this.pointerNdc = this.pointerTarget;
    const pv = this.u.uPointer.value as Vector4;
    const cam = this.camera;
    const dir = this.scratch.set(this.pointerNdc[0], this.pointerNdc[1], 0.5).unproject(cam);
    dir.sub(cam.position).normalize();
    if (dir.y < -0.005 && this.pointerStrength > 0.001) {
      const k = -cam.position.y / dir.y;
      pv.set(cam.position.x + dir.x * k, cam.position.z + dir.z * k, this.pointerStrength * 0.6, 1);
    } else pv.set(0, 50, 0, 1);
  }

  private updateLife(): void {
    const gusts = activeGusts(this.time);
    const [g0, g1] = gusts;
    (this.u.uGust0.value as Vector4).set(g0.front, g0.strength, g0.width, 0);
    (this.u.uGust1.value as Vector4).set(g1.front, g1.strength, g1.width, 0);

    const night = this.u.uNight.value as number;
    const wind = this.framing.wind;
    const ps = this.petals;
    if (ps) {
      const P = ps.p.array as Float32Array;
      const C = ps.c.array as Float32Array;
      const R = ps.r.array as Float32Array;
      for (let i = 0; i < ps.count; i++) {
        const q = petalAt(i, this.time, gusts);
        const col = PETAL_COLOURS[q.colour] ?? [1, 1, 1];
        const k = i * 4;
        P[k] = q.x;
        P[k + 1] = q.y;
        P[k + 2] = q.z;
        P[k + 3] = q.size;
        C[k] = col[0];
        C[k + 1] = col[1];
        C[k + 2] = col[2];
        C[k + 3] = q.alpha * (1 - night * 0.6) * Math.min(1, wind * 1.2);
        R[k] = q.turn;
        R[k + 1] = q.squash;
      }
      ps.p.needsUpdate = true;
      ps.c.needsUpdate = true;
      ps.r.needsUpdate = true;
    }
    const fs = this.fireflies;
    if (fs) {
      fs.mesh.visible = night > 0.02;
      if (!fs.mesh.visible) return;
      const P = fs.p.array as Float32Array;
      const C = fs.c.array as Float32Array;
      const R = fs.r.array as Float32Array;
      for (let i = 0; i < fs.count; i++) {
        const q = fireflyAt(i, this.time);
        const k = i * 4;
        P[k] = q.x;
        P[k + 1] = q.y;
        P[k + 2] = q.z;
        P[k + 3] = q.size;
        C[k] = FIREFLY_GLOW[0];
        C[k + 1] = FIREFLY_GLOW[1];
        C[k + 2] = FIREFLY_GLOW[2];
        C[k + 3] = q.alpha * night;
        R[k] = 0;
        R[k + 1] = 1;
      }
      fs.p.needsUpdate = true;
      fs.c.needsUpdate = true;
      fs.r.needsUpdate = true;
    }
  }

  /** Where the camera is heading for the current page kind. */
  private target(): Framing {
    return this.reducedMotion ? stillFraming(this.mode) : FRAMINGS[this.mode];
  }

  /** The camera or the scroll journey is still gliding: every display frame is drawn. */
  private settling(): boolean {
    const t = this.target();
    const f = this.framing;
    return (
      Math.abs(f.horizon - t.horizon) > 0.002 ||
      Math.abs(f.height - t.height) > 0.004 ||
      Math.abs(f.yaw - t.yaw) > 0.05 ||
      Math.abs(f.x - t.x) > 0.004 ||
      Math.abs(this.journey - this.journeyTarget) > 0.002
    );
  }

  /** Milliseconds between drawn frames right now (0 = every display frame); see pace.ts. */
  private paceInterval(): number {
    if (this.reducedMotion) return 0;
    return frameInterval({
      mode: this.mode,
      settling: this.settling(),
      idleSeconds: (performance.now() - this.lastInput) / 1000,
      focused: this.focused,
    });
  }

  /**
   * Ask for a frame: on the next display frame, or after `delayMs` (a timer for most of a slow
   * frame's gap, so the page and the compositor can rest, then the display frame after it).
   * A request without delay replaces a waiting timer.
   */
  private requestFrame(delayMs = 0): void {
    if (this.disposed || this.lost || !this.ready) return;
    if (this.paused && !this.reducedMotion) return;
    if (delayMs <= 0 && this.timer) {
      window.clearTimeout(this.timer);
      this.timer = 0;
    }
    if (this.raf || this.timer) return;
    if (delayMs > 0)
      this.timer = window.setTimeout(() => {
        this.timer = 0;
        this.requestFrame();
      }, delayMs);
    else this.raf = requestAnimationFrame(this.frame);
  }

  private stop(): void {
    if (this.raf) cancelAnimationFrame(this.raf);
    if (this.timer) window.clearTimeout(this.timer);
    this.raf = 0;
    this.timer = 0;
  }

  /** Wait for the next frame of a paced scene: a timer for most of the gap, then a display frame. */
  private requestPaced(sinceMs: number, intervalMs: number): void {
    const wait = intervalMs - sinceMs - 12;
    this.requestFrame(wait > 2 ? wait : 0);
  }

  private readonly frame = (now: number): void => {
    this.raf = 0;
    if (this.disposed || this.lost) return;
    const since = this.last < 0 ? Number.POSITIVE_INFINITY : now - this.last;
    const pace = this.paceInterval();
    if (!frameDue(since, pace)) {
      this.requestPaced(since, pace);
      return;
    }
    const interval = this.last < 0 ? 16.7 : since;
    this.last = now;
    const dt = Math.min(0.1, interval / 1000);
    this.wall += dt;
    if (this.freezeAt === undefined && !this.reducedMotion) {
      this.time += dt;
      this.cloudShift += dt * CLOUD_DRIFT * this.framing.drift;
    }
    this.u.uTime.value = this.time;
    this.u.uCloudShift.value = this.cloudShift;
    if (this.blender.update(this.reducedMotion ? 10 : dt)) this.applyPalette(this.blender.current);
    this.updateCamera(dt);
    this.updatePointer(dt);
    this.updateLife();
    if (this.pixelRatioDirty) {
      this.applyPixelRatio();
      this.updateCamera(0);
    }

    const t0 = this.debug ? performance.now() : 0;
    this.renderer.render(this.scene, this.camera);
    if (this.debug) {
      this.debug.draws++;
      if (this.debug.sync) {
        const px = new Uint8Array(4);
        this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, px);
      }
      this.debug.frameMs.push(performance.now() - t0);
      this.debug.intervalMs.push(interval);
      if (this.debug.frameMs.length > 240) this.debug.frameMs.shift();
      if (this.debug.intervalMs.length > 240) this.debug.intervalMs.shift();
    }
    this.frames++;
    if (!this.firstDone) {
      this.firstDone = true;
      this.onFirstFrame?.();
    }
    if (this.reducedMotion) return;

    // auto quality: measure ~90 frames after start-up, step down when slow (at most twice).
    // Frames are judged against the pace they were drawn at; only a pass at the full rate ends
    // the measuring (a calm page at 30 fps says little about the hero at 60).
    if (this.requested === "auto" && this.steps < 2 && this.frames - this.tierFrame > AUTO_WARMUP_FRAMES) {
      if (pace !== this.samplingPace) {
        this.sampling = [];
        this.samplingPace = pace;
      }
      this.sampling.push(interval);
      if (this.sampling.length >= AUTO_SAMPLE_FRAMES) {
        const slow = shouldStepDown(this.sampling, pace > 0 ? pace : undefined);
        const lower = slow ? lowerTier(this.tier) : null;
        this.sampling = [];
        if (lower) {
          this.steps++;
          this.setTier(lower);
        } else if (pace === 0) this.steps = 2;
      }
    }
    const next = this.paceInterval();
    if (next > 0) this.requestPaced(0, next);
    else this.requestFrame();
  };
}

/**
 * Create the living meadow on a canvas. Returns null when hardware WebGL 2 is not available, so
 * the still poster stays in place.
 */
export function createMeadowScene(options: MeadowSceneOptions): MeadowScene | null {
  let gl: WebGL2RenderingContext | null = null;
  try {
    gl = options.canvas.getContext("webgl2", {
      alpha: false,
      antialias: true,
      depth: true,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      powerPreference: "high-performance",
      failIfMajorPerformanceCaveat: true,
    });
  } catch {
    gl = null;
  }
  if (!gl || gl.isContextLost()) return null;
  try {
    const meadow = new Meadow(options, gl);
    meadow.start();
    return meadow;
  } catch {
    return null;
  }
}
