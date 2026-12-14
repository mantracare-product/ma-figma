/**
 * Client-side compositing of the Simli video onto a canvas.
 *
 * Keyed faces have the key colour removed (WebGL, with a 2D canvas fallback).
 * Other faces are copied through unchanged and feathered with a CSS mask.
 */

import type { ChromaKeySettings } from '../../../config/avatars';

export interface FrameRenderer {
  draw(video: HTMLVideoElement): void;
  dispose(): void;
}

type Rgb = [number, number, number];

export function parseHexColor(hex: string): Rgb {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex);
  const value = match ? parseInt(match[1], 16) : 0x00ff00;
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

/** BT.601 chroma, so brightness changes on the green screen do not matter. */
function chroma(r: number, g: number, b: number): [number, number] {
  return [-0.168736 * r - 0.331264 * g + 0.5 * b, 0.5 * r - 0.418688 * g - 0.081312 * b];
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / Math.max(edge1 - edge0, 1e-5)));
  return t * t * (3 - 2 * t);
}

function keyChannel(key: Rgb): 0 | 1 | 2 {
  if (key[1] >= key[0] && key[1] >= key[2]) return 1;
  return key[0] >= key[2] ? 0 : 2;
}

/** Keys one pixel (channels 0..1) and returns spill-suppressed rgb plus alpha. */
export function keyPixel(rgb: Rgb, settings: ChromaKeySettings): [number, number, number, number] {
  const key = parseHexColor(settings.color);
  const [cb, cr] = chroma(...rgb);
  const [keyCb, keyCr] = chroma(...key);
  const distance = Math.hypot(cb - keyCb, cr - keyCr);
  const alpha = smoothstep(settings.similarity, settings.similarity + settings.smoothness, distance);
  const spill = 1 - smoothstep(settings.similarity, settings.similarity + settings.spill, distance);

  const out: Rgb = [rgb[0], rgb[1], rgb[2]];
  const channel = keyChannel(key);
  const others = Math.max(...out.filter((_, i) => i !== channel));
  out[channel] += (Math.min(out[channel], others) - out[channel]) * spill;
  return [out[0], out[1], out[2], alpha];
}

const VERTEX_SHADER = `
attribute vec2 position;
varying vec2 uv;
void main() {
  uv = vec2((position.x + 1.0) / 2.0, (1.0 - position.y) / 2.0);
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const FRAGMENT_SHADER = `
precision mediump float;
varying vec2 uv;
uniform sampler2D frame;
uniform vec2 texel;
uniform vec3 keyColor;
uniform vec3 keyMask;
uniform float similarity;
uniform float smoothness;
uniform float spill;
uniform float feather;

vec2 chroma(vec3 c) {
  return vec2(dot(c, vec3(-0.168736, -0.331264, 0.5)), dot(c, vec3(0.5, -0.418688, -0.081312)));
}
float keyDistance(vec2 at) {
  return distance(chroma(texture2D(frame, at).rgb), chroma(keyColor));
}
float alphaAt(vec2 at) {
  return smoothstep(similarity, similarity + max(smoothness, 0.00001), keyDistance(at));
}
void main() {
  vec3 color = texture2D(frame, uv).rgb;
  float alpha = alphaAt(uv);
  if (feather > 0.0) {
    vec2 o = texel * feather;
    float around = (alphaAt(uv + vec2(o.x, 0.0)) + alphaAt(uv - vec2(o.x, 0.0))
                  + alphaAt(uv + vec2(0.0, o.y)) + alphaAt(uv - vec2(0.0, o.y))) / 4.0;
    alpha = min(alpha, (alpha + around) / 2.0);
  }
  float amount = 1.0 - smoothstep(similarity, similarity + max(spill, 0.00001), keyDistance(uv));
  float others = max(max(color.r * (1.0 - keyMask.r), color.g * (1.0 - keyMask.g)), color.b * (1.0 - keyMask.b));
  color = mix(color, min(color, vec3(others)), keyMask * amount);
  gl_FragColor = vec4(color * alpha, alpha);
}`;

function fitCanvas(canvas: HTMLCanvasElement, video: HTMLVideoElement): boolean {
  const { videoWidth: width, videoHeight: height } = video;
  if (!width || !height) return false;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  return true;
}

function createWebGlRenderer(canvas: HTMLCanvasElement, settings: ChromaKeySettings): FrameRenderer | null {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true });
  if (!gl) return null;

  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX_SHADER],
    [gl.FRAGMENT_SHADER, FRAGMENT_SHADER],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const key = parseHexColor(settings.color);
  const mask: Rgb = [0, 0, 0];
  mask[keyChannel(key)] = 1;
  gl.uniform3f(uniform('keyColor'), ...key);
  gl.uniform3f(uniform('keyMask'), ...mask);
  gl.uniform1f(uniform('similarity'), settings.similarity);
  gl.uniform1f(uniform('smoothness'), settings.smoothness);
  gl.uniform1f(uniform('spill'), settings.spill);
  gl.uniform1f(uniform('feather'), settings.feather);
  const texel = uniform('texel');

  return {
    draw(video) {
      if (!fitCanvas(canvas, video)) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(texel, 1 / canvas.width, 1 / canvas.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      // The context stays with the canvas element, which may be reused.
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

function create2dRenderer(canvas: HTMLCanvasElement, settings: ChromaKeySettings | null): FrameRenderer | null {
  const context = canvas.getContext('2d', { willReadFrequently: settings !== null });
  if (!context) return null;

  return {
    draw(video) {
      if (!fitCanvas(canvas, video)) return;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      if (!settings) return;

      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      const data = image.data;
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b, a] = keyPixel([data[i] / 255, data[i + 1] / 255, data[i + 2] / 255], settings);
        data[i] = r * 255;
        data[i + 1] = g * 255;
        data[i + 2] = b * 255;
        data[i + 3] = a * 255;
      }
      if (settings.feather > 0) featherAlpha(data, canvas.width, Math.round(settings.feather));
      context.putImageData(image, 0, 0);
    },
    dispose() {
      context.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}

/** Pulls edge alpha inward towards the average of its neighbours. */
function featherAlpha(data: Uint8ClampedArray, width: number, radius: number): void {
  const alpha = new Uint8ClampedArray(data.length / 4);
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];
  const step = Math.max(1, radius);
  for (let i = width * step; i < alpha.length - width * step; i++) {
    const around = (alpha[i - step] + alpha[i + step] + alpha[i - width * step] + alpha[i + width * step]) / 4;
    data[i * 4 + 3] = Math.min(alpha[i], (alpha[i] + around) / 2);
  }
}

/** Pass `null` settings to copy frames through without keying. */
export function createFrameRenderer(
  canvas: HTMLCanvasElement,
  settings: ChromaKeySettings | null
): FrameRenderer | null {
  return (settings && createWebGlRenderer(canvas, settings)) || create2dRenderer(canvas, settings);
}
