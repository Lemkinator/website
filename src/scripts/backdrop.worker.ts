// Every step (context/shader compile/link) fails open by returning
// silently: a transparent canvas over Banner's photo, never a visible error state.

import type { BackdropMessage } from './backdrop';

const VERTEX_SRC = `#version 300 es
void main() {
  vec2 pos = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(pos * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT_SRC = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_mouse;
uniform vec3 u_accent;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 5; i++) {
    v += amp * noise(p);
    p *= 2.02;
    amp *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution.xy;
  vec2 aspect = vec2(u_resolution.x / u_resolution.y, 1.0);
  vec2 p = (uv - 0.5) * aspect;

  vec2 mouse = (u_mouse - 0.5) * aspect;
  float d = length(p - mouse);
  p += (p - mouse) * 0.08 * smoothstep(0.85, 0.0, d);

  float t = u_time * 0.03;
  float n = fbm(p * 1.4 + vec2(t, -t * 0.6));
  n += 0.5 * fbm(p * 2.8 - vec2(t * 0.4, t * 0.25));
  n *= 0.66;

  float glow = smoothstep(0.35, 0.85, n);
  float vignette = smoothstep(1.15, 0.3, length(p));

  outColor = vec4(u_accent, glow * 0.4 * vignette);
}`;

const FRAME_INTERVAL_MS = 1000 / 30;

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

interface Renderer {
  resize(width: number, height: number): void;
  setMouse(x: number, y: number): void;
  setActive(active: boolean): void;
}

function createRenderer(
  canvas: OffscreenCanvas,
  accent: [number, number, number],
  width: number,
  height: number,
): Renderer | null {
  const ctx = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true });
  if (!ctx) return null;
  // Re-bound to a fresh const: TS narrowing on the original binding doesn't
  // carry into the nested closures (frame/resize) declared below.
  const gl: WebGL2RenderingContext = ctx;

  const vs = compile(gl, gl.VERTEX_SHADER, VERTEX_SRC);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SRC);
  if (!vs || !fs) return null;

  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  const linked = gl.getProgramParameter(program, gl.LINK_STATUS);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!linked) return null;

  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  const uResolution = gl.getUniformLocation(program, 'u_resolution');
  const uTime = gl.getUniformLocation(program, 'u_time');
  const uMouse = gl.getUniformLocation(program, 'u_mouse');
  const uAccent = gl.getUniformLocation(program, 'u_accent');

  let mouse: [number, number] = [0.5, 0.5];
  let active = false;
  let raf = 0;
  let lastDraw = 0;
  const startTime = performance.now();

  function resize(w: number, h: number) {
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      lastDraw = 0;
    }
  }

  function frame(now: number) {
    raf = 0;
    if (!active) return;
    raf = requestAnimationFrame(frame);
    if (now - lastDraw < FRAME_INTERVAL_MS - 1) return;
    lastDraw = now;
    gl.uniform2f(uResolution, canvas.width, canvas.height);
    gl.uniform1f(uTime, (now - startTime) / 1000);
    gl.uniform2f(uMouse, mouse[0], 1 - mouse[1]);
    gl.uniform3f(uAccent, accent[0], accent[1], accent[2]);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function schedule() {
    if (!raf && active) raf = requestAnimationFrame(frame);
  }

  resize(width, height);

  return {
    resize(w, h) {
      resize(w, h);
      schedule();
    },
    setMouse(x, y) {
      mouse = [x, y];
    },
    setActive(next) {
      active = next;
      schedule();
    },
  };
}

let renderer: Renderer | null = null;

addEventListener('message', (event: MessageEvent<BackdropMessage>) => {
  const msg = event.data;
  if (msg.type === 'init') {
    renderer = createRenderer(msg.canvas, msg.accent, msg.width, msg.height);
    renderer?.setActive(msg.active);
  } else if (msg.type === 'resize') {
    renderer?.resize(msg.width, msg.height);
  } else if (msg.type === 'mouse') {
    renderer?.setMouse(msg.x, msg.y);
  } else {
    renderer?.setActive(msg.active);
  }
});
