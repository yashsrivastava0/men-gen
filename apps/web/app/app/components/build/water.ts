/**
 * The water that clears a sketch into the finished screen, once. One small shader (WebGL 2) instead of a
 * 3D library. The graphics card needs up to half a second to translate it, and everything on the page
 * waits if anyone asks for the result meanwhile. So `prepareWater` starts it in a quiet moment, looks
 * again until it is done, and draws it once, empty. Until then, and without WebGL 2, the sketch fades.
 */
const VERTEX = "#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FRAGMENT = `#version 300 es
precision highp float;out vec4 o;uniform vec2 r;uniform float t,k;uniform vec3 a;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 u=gl_FragCoord.xy/r;float x=u.x;float c=mix(-.2,1.2,k);
 float top=c+.085+.016*sin(x*7.+t*5.)+.02*(n(vec2(x*4.,t*1.6))-.5);
 float bot=c-.085+.013*sin(x*6.-t*4.+1.)+.022*(n(vec2(x*5.+9.,t*1.4))-.5);
 float inside=smoothstep(bot-.004,bot+.004,u.y)*(1.-smoothstep(top-.004,top+.004,u.y));
 float d=(u.y-bot)/(top-bot);vec2 q=vec2(x*5.,u.y*11.-t*1.4);
 float ca=pow(1.-abs(n(q+n(q*1.7+t)*1.3)*2.-1.),5.);
 vec3 col=mix(a*.82,mix(a,vec3(1.),.42),smoothstep(0.,1.,d));col+=ca*.32;
 float rim=smoothstep(.93,1.,d)+smoothstep(.06,0.,d)*.6;col=mix(col,vec3(1.),clamp(rim,0.,1.)*.75);
 float al=inside*mix(.8,.96,1.-abs(d*2.-1.));o=vec4(col*al,al);}`;

export interface Water {
  /** `k` from 0 (below the screen) to 1 (above it). */
  draw: (k: number, seconds: number) => void;
  tint: (colour: string) => void;
  dispose: () => void;
}

/** The middle of the band, as a part of the screen's height from the bottom. */
export const waterLine = (k: number): number => Math.min(1, Math.max(0, -0.2 + 1.4 * k));

/** The page moves here first; the water is needed ten seconds later at the earliest. */
const QUIET_MS = 2200;
const LOOK_AGAIN_MS = 160;

/** Makes the water without holding the page up, and hands it over when it can be drawn. */
export function prepareWater(canvas: HTMLCanvasElement, done: (water: Water) => void): () => void {
  let timer = 0;
  let idle = 0;
  let water: Water | null = null;
  const start = () => {
    const gl = canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: false });
    const program = gl && !gl.isContextLost() ? translate(gl) : null;
    if (!gl || !program) return;
    const together = gl.getExtension("KHR_parallel_shader_compile");
    const look = () => {
      if (together && !gl.getProgramParameter(program, together.COMPLETION_STATUS_KHR)) {
        timer = window.setTimeout(look, LOOK_AGAIN_MS);
        return;
      }
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
      water = waterOf(gl, program);
      done(water);
    };
    // a browser that cannot say when it is done gets a second before it is asked
    timer = window.setTimeout(look, together ? LOOK_AGAIN_MS : 1000);
  };
  timer = window.setTimeout(() => {
    if (window.requestIdleCallback) idle = window.requestIdleCallback(start, { timeout: 1500 });
    else start();
  }, QUIET_MS);
  return () => {
    window.clearTimeout(timer);
    window.cancelIdleCallback?.(idle);
    water?.dispose();
  };
}

/** Hands the shader to the graphics card. Nothing here asks how it went. */
function translate(gl: WebGL2RenderingContext): WebGLProgram | null {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return program;
}

function waterOf(gl: WebGL2RenderingContext, program: WebGLProgram): Water {
  const { canvas } = gl;
  // biome-ignore lint/correctness/useHookAtTopLevel: WebGL's useProgram, not a React hook
  gl.useProgram(program);
  const corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const [k, t, a] = [at("k"), at("t"), at("a")];
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.uniform2f(at("r"), canvas.width, canvas.height);
  const water: Water = {
    draw(part, seconds) {
      gl.uniform1f(k, part);
      gl.uniform1f(t, seconds);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    tint(colour) {
      const [red, green, blue] = rgbOf(colour);
      gl.uniform3f(a, red, green, blue);
    },
    dispose() {
      gl.deleteProgram(program);
      gl.deleteBuffer(corners);
    },
  };
  water.draw(0, 0);
  return water;
}

/** Any CSS colour as three numbers from 0 to 1. */
function rgbOf(colour: string): [number, number, number] {
  const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!pen) return [0.06, 0.46, 0.57];
  pen.fillStyle = colour;
  pen.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0] = pen.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}
