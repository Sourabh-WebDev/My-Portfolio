'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * A full-size sheet of old paper carrying the name slide. When `burning` turns
 * true it burns away from the middle, leaving transparent pixels behind.
 * Falls back to a fading DOM sheet when WebGL is unavailable.
 */

export const BURN_SECONDS = 1.7;

const PAPER = '#e6d3ac';
const INK = '#2b1a10';
const RUST = '#9a3b1c';

const VERTEX = `
attribute vec2 p;
varying vec2 uv;
void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAGMENT = `
precision highp float;
varying vec2 uv;
uniform sampler2D sheet;
uniform vec2 aspect;   // size relative to the shorter side
uniform float burn;    // 0 = intact, 1 = gone
uniform float time;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return v;
}

void main() {
  vec2 q = uv * aspect;
  float reach = length(aspect) * 0.5;
  float field = length(q - aspect * 0.5) / reach * 0.75 + fbm(q * 4.0) * 0.5;
  float v = field - mix(-0.12, 1.25, burn);

  // Paper: fibres, blotches and a darker rim
  vec3 col = texture2D(sheet, uv).rgb;
  col *= 0.9 + 0.14 * fbm(q * 5.0 + 40.0) + 0.05 * (hash(floor(q * 700.0)) - 0.5);
  vec2 rim = min(uv, 1.0 - uv) * aspect;
  col *= mix(0.72, 1.0, smoothstep(0.0, 0.22, min(rim.x, rim.y) + 0.05 * fbm(q * 7.0)));

  // Scorch -> char -> ember towards the burning edge
  col = mix(col, col * vec3(0.5, 0.3, 0.16), 1.0 - smoothstep(0.06, 0.24, v));
  col = mix(col, vec3(0.035, 0.02, 0.015), 1.0 - smoothstep(0.03, 0.1, v));
  float flicker = 0.75 + 0.5 * noise(q * 14.0 + vec2(0.0, -time * 5.0));
  col += vec3(1.0, 0.33, 0.05) * exp(-max(v, 0.0) * 55.0) * flicker * 1.3;
  col += vec3(1.0, 0.75, 0.35) * exp(-max(v, 0.0) * 190.0) * flicker;

  // Inside the hole: only the glow spilling off the edge
  float inside = 1.0 - smoothstep(-0.004, 0.002, v);
  float glow = exp(min(v, 0.0) * 38.0) * 0.5 * flicker * (1.0 - smoothstep(0.9, 1.0, burn));
  vec4 hole = vec4(vec3(1.0, 0.42, 0.1) * glow, glow * 0.6);
  gl_FragColor = mix(vec4(min(col, 1.0), 1.0), hole, inside);
}`;

/** Draws the sheet's text; the shader adds the paper texture. */
function drawSheet(w: number, h: number, scale: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const family = getComputedStyle(document.body).fontFamily;
  const cssW = w / scale;
  const text = (value: string, y: number, size: number, weight: number, color: string, spacing: number) => {
    ctx.font = `${weight} ${size * scale}px ${family}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing * size * scale}px`;
    ctx.fillStyle = color;
    ctx.fillText(value, w / 2, y);
  };

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const title = Math.min(Math.max(56, cssW * 0.13), 224);
  const small = cssW < 768 ? 14 : 18;
  const line = title * 0.9 * scale;
  text('PORTFOLIO', h / 2 - line - small * 2.2 * scale, small, 600, RUST, 0.4);
  text('Sourabh', h / 2 - line / 2, title, 900, RUST, -0.04);
  text('Verma', h / 2 + line / 2, title, 900, INK, -0.04);
  text('FULL STACK DEVELOPER', h / 2 + line + small * 2.6 * scale, small, 500, INK, cssW < 768 ? 0.15 : 0.3);
  return canvas;
}

function createRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;

  const scale = Math.min(window.devicePixelRatio || 1, 1.5);
  const w = (canvas.width = Math.round(window.innerWidth * scale));
  const h = (canvas.height = Math.round(window.innerHeight * scale));
  gl.viewport(0, 0, w, h);

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  const sheet = drawSheet(w, h, scale);
  if (!sheet || !gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const short = Math.min(w, h);
  gl.uniform2f(gl.getUniformLocation(program, 'aspect'), w / short, h / short);
  const burnAt = gl.getUniformLocation(program, 'burn');
  const timeAt = gl.getUniformLocation(program, 'time');

  return (burn: number, time: number) => {
    gl.uniform1f(burnAt, burn);
    gl.uniform1f(timeAt, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

export function PaperBurn({ burning }: { burning: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderRef = useRef<ReturnType<typeof createRenderer>>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // Wait for the web font, otherwise the sheet is drawn in a system font.
    document.fonts.ready.then(() => {
      if (cancelled || !canvasRef.current) return;
      renderRef.current = createRenderer(canvasRef.current);
      if (renderRef.current) renderRef.current(0, 0);
      else setFallback(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!burning) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const time = Math.max(0, now - start) / 1000;
      const t = Math.min(time / BURN_SECONDS, 1);
      renderRef.current?.(t * (0.45 + 0.55 * t), time);
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [burning]);

  if (fallback) {
    return (
      <div
        className="absolute inset-0 flex items-center justify-center text-center font-black leading-[0.9] transition-opacity duration-700"
        style={{ background: PAPER, color: INK, fontSize: 'clamp(3.5rem, 13vw, 14rem)', opacity: burning ? 0 : 1 }}
      >
        Sourabh
        <br />
        Verma
      </div>
    );
  }
  return <canvas ref={canvasRef} className="absolute inset-0 size-full" />;
}
