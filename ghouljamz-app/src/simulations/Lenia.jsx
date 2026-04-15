/**
 * Lenia.jsx — Ghost Species WebGL2 Simulation
 * Orbium unicaudatus ignis var. phantasma
 *
 * Pipeline (per frame):
 *   [N × spf] SIM_FRAG passes  — convolution → growth → state update
 *   DISPLAY_FRAG pass           — palette mapping (lantern / spectral)
 *   BLOOM_FRAG × 3              — extract → blur H → blur V
 *   Composite                   — display + bloom → canvas
 *
 * KEY FIX (v2): Display and bloom textures are RGBA8, not RGBA32F.
 * RGBA32F framebuffers are unreliable for display on many GPUs even with
 * EXT_color_buffer_float. RGBA8 is universally renderable and sufficient
 * for palette output. Sim state textures remain RGBA32F.
 *
 * Imperative API via leniaControlRef (bypass React for 60fps):
 *   setParams(params)   — upload uniforms, rebuild kernel if R changed
 *   spawnGhosts(count)  — merge new Ignis seeds into field
 *   getState()          — { frameCount, mass, fps }
 */

import { useEffect, useRef, useCallback } from 'react';
import { GHOST_DEFAULTS, validateParams, clampParam } from '../utils/parameterSpace';

// ─── Exported imperative handle ──────────────────────────────────────────────
export const leniaControlRef = {
  setParams:   null,
  spawnGhosts: null,
  getState:    null,
};

const N       = 256;
const BLOOM_N = 64;

// ─── Ignis RLE seed (R=13 native) ────────────────────────────────────────────
const IGNIS_RLE = `10.IPQMF$8.pKpRpSpTpWpUpQpBM$6.XqGV2DSpSqNqQqKpPSB$5.qBpX5.pOrHrSrMqSpTS$4.qCpQ6.rAtAtDsPrSqTpRP$4.rD6.pUuDuQtWtLsPrNqMqHA$3.uG7.uGwQvCuFuAtFrSqQpTN$2.vAL6.rKyFxLvIvBuTsXqWqFqAU$.tXqB7.wGyOyLxHwVuPqWpEpCpTpA$rDMpO6.sOxFyL2yOwDqR2.EpJpD$.WpH5.pIvNwSxQxXvEsS$3pOpT$.TpPU3.sHtOuJuQqC7.qH$.HpJpPXIrKsFsStBpV7.pApH$2.MpGpMsStHsSrXqU8.rP$3.GrJtPuHtHrD8.sH$3.GrOsXtLsSU7.sC$4.pPrQrJpHpOQ5.qXT$5.pK.JpHpOWOQpMqHqG$8.KpEpMpQpLVqU$13.qD$12.pB!`;

function decodeRLE(rle) {
  const cells = [];
  let row = [], count = '', i = 0;
  while (i < rle.length) {
    const c = rle[i++];
    if (c === '!') break;
    if (c >= '0' && c <= '9') { count += c; continue; }
    const n = count === '' ? 1 : parseInt(count, 10);
    count = '';
    if (c === '$') {
      for (let k = 0; k < n; k++) { cells.push([...row]); row = []; }
    } else if (c === 'b' || c === '.') {
      for (let k = 0; k < n; k++) row.push(0);
    } else {
      let val;
      if (c >= 'A' && c <= 'Z') val = (c.charCodeAt(0) - 64) / 25;
      else if (c >= 'p' && c <= 'y') val = (c.charCodeAt(0) - 111) / 10 + 0.5;
      else val = 0.5;
      for (let k = 0; k < n; k++) row.push(val);
    }
  }
  if (row.length) cells.push(row);
  return cells;
}

function scaleSeed(cells, srcR, dstR) {
  const srcSide = srcR * 2 + 1, dstSide = dstR * 2 + 1;
  const src = new Float32Array(srcSide * srcSide);
  for (let r = 0; r < Math.min(cells.length, srcSide); r++)
    for (let c = 0; c < Math.min(cells[r].length, srcSide); c++)
      src[r * srcSide + c] = cells[r][c];
  const dst = new Float32Array(dstSide * dstSide);
  const sx = (srcSide - 1) / (dstSide - 1), sy = sx;
  for (let dr = 0; dr < dstSide; dr++) {
    for (let dc = 0; dc < dstSide; dc++) {
      const sr = dr * sy, sc2 = dc * sx;
      const r0 = Math.floor(sr), c0 = Math.floor(sc2);
      const r1 = Math.min(r0+1, srcSide-1), c1 = Math.min(c0+1, srcSide-1);
      const fr = sr - r0, fc = sc2 - c0;
      dst[dr * dstSide + dc] =
        src[r0*srcSide+c0]*(1-fr)*(1-fc) + src[r0*srcSide+c1]*(1-fr)*fc +
        src[r1*srcSide+c0]*fr*(1-fc)     + src[r1*srcSide+c1]*fr*fc;
    }
  }
  return { data: dst, side: dstSide };
}

function buildKernel(R) {
  const side = R * 2 + 1;
  const data = new Float32Array(side * side);
  let sum = 0;
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      const r = Math.sqrt(dx*dx + dy*dy) / R;
      if (r >= 1 || r <= 0) continue;
      const v = Math.exp(4 - 4 / (4 * r * (1 - r)));
      data[(dy+R)*side+(dx+R)] = v;
      sum += v;
    }
  }
  for (let i = 0; i < data.length; i++) data[i] /= sum;
  return { data, side };
}

// ─── WebGL helpers ────────────────────────────────────────────────────────────
function createShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
    throw new Error(`Shader compile:\n${gl.getShaderInfoLog(s)}`);
  return s;
}
function createProgram(gl, v, f) {
  const p = gl.createProgram();
  gl.attachShader(p, createShader(gl, gl.VERTEX_SHADER, v));
  gl.attachShader(p, createShader(gl, gl.FRAGMENT_SHADER, f));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS))
    throw new Error(`Program link: ${gl.getProgramInfoLog(p)}`);
  return p;
}

// Sim state: RGBA32F — needs float precision
function createFloatTex(gl, w, h) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, null);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return t;
}

// Display / bloom: RGBA8 — universally renderable, supports LINEAR filter
function createRGBA8Tex(gl, w, h, linear = false) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const f = linear ? gl.LINEAR : gl.NEAREST;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return t;
}

function createFBO(gl, tex) {
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (status !== gl.FRAMEBUFFER_COMPLETE)
    console.error(`FBO incomplete: 0x${status.toString(16)}`);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return fbo;
}

function bindTex(gl, prog, name, tex, unit) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.uniform1i(gl.getUniformLocation(prog, name), unit);
}

// ─── Shaders ──────────────────────────────────────────────────────────────────
const VERT = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() { v_uv = a_pos * 0.5 + 0.5; gl_Position = vec4(a_pos, 0.0, 1.0); }`;

const SIM_FRAG = `#version 300 es
precision highp float;
uniform sampler2D u_state, u_kernel;
uniform float u_mu, u_sigma, u_dt, u_trailDecay;
uniform int u_R, u_landscape;
uniform vec2 u_res;
out vec4 fragColor;
in vec2 v_uv;

// Per-pixel sigma — landscape modulates the survival niche spatially.
// Organisms cohere where sigma is low, dissolve where sigma is high.
float landscapeSigma() {
  float s = u_sigma;
  if (u_landscape == 1) {
    // Radial: tight at center, wide at edges
    float r = length(v_uv - 0.5) * 2.0;
    s = u_sigma * (0.65 + 0.70 * r);
  } else if (u_landscape == 2) {
    // Waves: sinusoidal rivers of different physics
    s = u_sigma * (0.75 + 0.50 * sin(15.708 * v_uv.x) * sin(12.566 * v_uv.y));
  } else if (u_landscape == 3) {
    // Islands: sigma minima at three anchor points — organisms pool here
    float d0 = length(v_uv - vec2(0.25, 0.30));
    float d1 = length(v_uv - vec2(0.70, 0.65));
    float d2 = length(v_uv - vec2(0.50, 0.50));
    float minD = min(min(d0, d1), d2);
    s = u_sigma * (0.60 + 0.80 * minD);
  }
  return clamp(s, 0.009, 0.024);
}

float growth(float u, float sigma) {
  float d = u - u_mu;
  return 2.0 * exp(-(d*d) / (2.0*sigma*sigma)) - 1.0;
}
void main() {
  float potential = 0.0;
  int R = u_R;
  for (int dy = -18; dy <= 18; dy++) {
    for (int dx = -18; dx <= 18; dx++) {
      if (abs(dx) > R || abs(dy) > R) continue;
      float cell = texture(u_state, v_uv + vec2(float(dx),float(dy)) * u_res).r;
      vec2 kUV = (vec2(float(dx+R), float(dy+R)) + 0.5) / float(2*R+1);
      potential += cell * texture(u_kernel, kUV).r;
    }
  }
  vec4 prev = texture(u_state, v_uv);
  float cell = prev.r, trail = prev.g;
  float sigma = landscapeSigma();
  float g = growth(potential, sigma);
  float nc = clamp(cell + u_dt * g, 0.0, 1.0);
  fragColor = vec4(nc, max(nc, trail * u_trailDecay), potential, g);
}`;

const DISPLAY_FRAG = `#version 300 es
precision highp float;
uniform sampler2D u_state;
uniform float u_time;
uniform int u_palette;
out vec4 fragColor;
in vec2 v_uv;

vec3 lantern(float d, float pot, float tr) {
  vec3 bg = vec3(0.004, 0.003, 0.022);
  if (d < 0.005 && tr < 0.015) return bg + vec3(0.15, 0.05, 0.3) * tr * 0.5;
  vec3 core = mix(vec3(0.38,0.12,0.68), vec3(1.0,0.74,0.06), d*d);
  core = mix(core, vec3(1.0,0.9,0.55), smoothstep(0.6,0.92,d) * 2.5);
  float hue = fract(pot * 3.7 + u_time * 0.025 + d * 0.5);
  vec3 shimmer = 0.5 + 0.5*cos(6.2831853*(hue + vec3(0.0,0.333,0.667)));
  core = mix(core, shimmer, 0.18 * d);
  return mix(bg, core, smoothstep(0.01, 0.08, d));
}

vec3 spectral(float d, float pot, float tr) {
  vec3 bg = vec3(0.0, 0.0, 0.04);
  float hue = fract(pot * 2.5 + u_time * 0.015 + d * 0.3);
  vec3 col = 0.5 + 0.5*cos(6.2831853*(hue + vec3(0.0,0.333,0.667)));
  return mix(bg, col * (d*1.5 + tr*0.3), smoothstep(0.01, 0.06, d + tr*0.3));
}

void main() {
  vec4 s = texture(u_state, v_uv);
  vec3 col = u_palette == 0
    ? lantern(s.r, s.b, s.g)
    : spectral(s.r, s.b, s.g);
  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

const BLOOM_EXTRACT = `#version 300 es
precision highp float;
uniform sampler2D u_tex;
uniform float u_bloomStr;
out vec4 fragColor;
in vec2 v_uv;
void main() {
  vec3 c = texture(u_tex, v_uv).rgb;
  float lum = dot(c, vec3(0.2126,0.7152,0.0722));
  fragColor = vec4(clamp(c * smoothstep(0.30,0.60,lum) * u_bloomStr, 0.0, 1.0), 1.0);
}`;

const BLOOM_BLUR = `#version 300 es
precision highp float;
uniform sampler2D u_tex;
uniform vec2 u_dir;
out vec4 fragColor;
in vec2 v_uv;
void main() {
  float w[5]; w[0]=0.227; w[1]=0.1946; w[2]=0.1216; w[3]=0.054; w[4]=0.0162;
  vec3 acc = texture(u_tex, v_uv).rgb * w[0];
  for (int i=1; i<=4; i++) {
    acc += texture(u_tex, v_uv + u_dir*float(i)).rgb * w[i];
    acc += texture(u_tex, v_uv - u_dir*float(i)).rgb * w[i];
  }
  fragColor = vec4(clamp(acc, 0.0, 1.0), 1.0);
}`;

const COMPOSITE = `#version 300 es
precision highp float;
uniform sampler2D u_display, u_bloom;
out vec4 fragColor;
in vec2 v_uv;
void main() {
  vec3 col = texture(u_display, v_uv).rgb + texture(u_bloom, v_uv).rgb * 0.7;
  col = pow(col / (col + 1.0), vec3(1.0/2.2));
  fragColor = vec4(col, 1.0);
}`;

// ─── Component ────────────────────────────────────────────────────────────────
export default function Lenia() {
  const canvasRef = useRef(null);
  const glRef     = useRef(null);
  const sRef      = useRef({
    params: validateParams({ ...GHOST_DEFAULTS }),
    programs: {}, textures: {}, fbos: {},
    quad: null, cur: 0,
    lastR: null, kernelTex: null,
    frameCount: 0, lastTime: 0, fps: 60, mass: 0,
    rafId: null, seasonPhase: 0,
  });

  const initGL = useCallback(() => {
    const canvas = canvasRef.current;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
    if (!gl) { console.error('WebGL2 unavailable'); return false; }
    if (!gl.getExtension('EXT_color_buffer_float'))
      { console.error('EXT_color_buffer_float required'); return false; }
    glRef.current = gl;
    const s = sRef.current;

    const prog = (f) => createProgram(gl, VERT, f);
    s.programs = {
      sim:          prog(SIM_FRAG),
      display:      prog(DISPLAY_FRAG),
      bloomExtract: prog(BLOOM_EXTRACT),
      bloomBlur:    prog(BLOOM_BLUR),
      composite:    prog(COMPOSITE),
    };

    // VAO — attribute location 0 for all programs (single attribute)
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    s.quad = vao;

    // Sim: RGBA32F ping-pong
    s.textures.state0 = createFloatTex(gl, N, N);
    s.textures.state1 = createFloatTex(gl, N, N);
    s.fbos.state0 = createFBO(gl, s.textures.state0);
    s.fbos.state1 = createFBO(gl, s.textures.state1);

    // Display: RGBA8 (palette output — no float needed)
    s.textures.display = createRGBA8Tex(gl, N, N, false);
    s.fbos.display = createFBO(gl, s.textures.display);

    // Bloom: RGBA8 with LINEAR (smooth downsample blur)
    s.textures.bloom0 = createRGBA8Tex(gl, BLOOM_N, BLOOM_N, true);
    s.textures.bloom1 = createRGBA8Tex(gl, BLOOM_N, BLOOM_N, true);
    s.fbos.bloom0 = createFBO(gl, s.textures.bloom0);
    s.fbos.bloom1 = createFBO(gl, s.textures.bloom1);

    seedField(gl, s);
    rebuildKernel(gl, s);
    return true;
  }, []);

  function seedField(gl, s, count = null, reset = true) {
    const n = count ?? s.params.count;
    const R = s.params.R;
    const cells = decodeRLE(IGNIS_RLE);
    const { data: seedData, side } = scaleSeed(cells, 13, R);

    let field = new Float32Array(N * N * 4);
    if (!reset) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.fbos[`state${s.cur}`]);
      gl.readPixels(0, 0, N, N, gl.RGBA, gl.FLOAT, field);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    // Grid placement — ensures even distribution, prevents clustering
    const cols = Math.ceil(Math.sqrt(n));
    const rows = Math.ceil(n / cols);
    const cellW = Math.floor(N / cols);
    const cellH = Math.floor(N / rows);
    let placed = 0;

    outer: for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        if (placed >= n) break outer;
        const jx = Math.floor((Math.random() - 0.5) * cellW * 0.5);
        const jy = Math.floor((Math.random() - 0.5) * cellH * 0.5);
        const cx  = col * cellW + Math.floor(cellW / 2) + jx;
        const cy  = row * cellH + Math.floor(cellH / 2) + jy;
        const ox  = cx - Math.floor(side / 2);
        const oy  = cy - Math.floor(side / 2);
        for (let dy = 0; dy < side; dy++) {
          for (let dx = 0; dx < side; dx++) {
            const v = seedData[dy * side + dx];
            if (v <= 0) continue;
            const px = ((ox + dx) % N + N) % N;
            const py = ((oy + dy) % N + N) % N;
            const idx = (py * N + px) * 4;
            field[idx]   = Math.min(1, field[idx] + v);
            field[idx+1] = field[idx];
          }
        }
        placed++;
      }
    }

    gl.bindTexture(gl.TEXTURE_2D, s.textures.state0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, N, N, 0, gl.RGBA, gl.FLOAT, field);
    gl.bindTexture(gl.TEXTURE_2D, s.textures.state1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, N, N, 0, gl.RGBA, gl.FLOAT, field);
    gl.bindTexture(gl.TEXTURE_2D, null);
    s.cur = 0;
  }

  function rebuildKernel(gl, s) {
    if (s.kernelTex) gl.deleteTexture(s.kernelTex);
    const R = s.params.R;
    const { data, side } = buildKernel(R);
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const rgba = new Float32Array(side * side * 4);
    for (let i = 0; i < data.length; i++) rgba[i*4] = data[i];
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, side, side, 0, gl.RGBA, gl.FLOAT, rgba);
    gl.bindTexture(gl.TEXTURE_2D, null);
    s.kernelTex = t;
    s.lastR = R;
  }

  function renderFrame(gl, s, ts) {
    const dt = Math.min((ts - s.lastTime) / 1000, 0.05);
    s.lastTime = ts;
    s.frameCount++;
    s.fps = s.fps * 0.95 + (1 / (dt + 0.001)) * 0.05;

    const p = s.params;
    p._sigmaNow = (p.seasonAmp > 0 && p.seasonSpeed > 0)
      ? clampParam('sigma', p.sigma + p.seasonAmp * Math.sin(s.seasonPhase += p.seasonSpeed * dt))
      : p.sigma;

    if (p.R !== s.lastR) rebuildKernel(gl, s);

    gl.bindVertexArray(s.quad);

    // Sim passes
    for (let i = 0; i < p.spf; i++) {
      const src = s.cur === 0 ? s.textures.state0 : s.textures.state1;
      const dst = s.cur === 0 ? s.fbos.state1     : s.fbos.state0;
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst);
      gl.viewport(0, 0, N, N);
      gl.useProgram(s.programs.sim);
      bindTex(gl, s.programs.sim, 'u_state',  src,          0);
      bindTex(gl, s.programs.sim, 'u_kernel', s.kernelTex,  1);
      gl.uniform1f(gl.getUniformLocation(s.programs.sim, 'u_mu'),         p.mu);
      gl.uniform1f(gl.getUniformLocation(s.programs.sim, 'u_sigma'),      p._sigmaNow);
      gl.uniform1f(gl.getUniformLocation(s.programs.sim, 'u_dt'),         p.dt);
      gl.uniform1i(gl.getUniformLocation(s.programs.sim, 'u_R'),          p.R);
      gl.uniform1f(gl.getUniformLocation(s.programs.sim, 'u_trailDecay'), p.trailDecay);
      gl.uniform2f(gl.getUniformLocation(s.programs.sim, 'u_res'),        1/N, 1/N);
      const LANDSCAPE_IDX = { uniform: 0, radial: 1, waves: 2, islands: 3 };
      gl.uniform1i(gl.getUniformLocation(s.programs.sim, 'u_landscape'),  LANDSCAPE_IDX[p.landscape] ?? 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      s.cur = 1 - s.cur;
    }

    // Mass sample (every 30 frames)
    if (s.frameCount % 30 === 0) {
      const fbo = s.cur === 0 ? s.fbos.state0 : s.fbos.state1;
      const tile = new Float32Array(32 * 32 * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.readPixels(112, 112, 32, 32, gl.RGBA, gl.FLOAT, tile);
      let sum = 0;
      for (let i = 0; i < tile.length; i += 4) sum += tile[i];
      s.mass = sum / (32 * 32);
    }

    // Display: RGBA32F state → RGBA8 palette
    const curTex = s.cur === 0 ? s.textures.state0 : s.textures.state1;
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.fbos.display);
    gl.viewport(0, 0, N, N);
    gl.useProgram(s.programs.display);
    bindTex(gl, s.programs.display, 'u_state', curTex, 0);
    gl.uniform1f(gl.getUniformLocation(s.programs.display, 'u_time'),    ts * 0.001);
    gl.uniform1i(gl.getUniformLocation(s.programs.display, 'u_palette'), p.palette === 'lantern' ? 0 : 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Bloom extract
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.fbos.bloom0);
    gl.viewport(0, 0, BLOOM_N, BLOOM_N);
    gl.useProgram(s.programs.bloomExtract);
    bindTex(gl, s.programs.bloomExtract, 'u_tex', s.textures.display, 0);
    gl.uniform1f(gl.getUniformLocation(s.programs.bloomExtract, 'u_bloomStr'), p.bloomStr);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Blur H
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.fbos.bloom1);
    gl.useProgram(s.programs.bloomBlur);
    bindTex(gl, s.programs.bloomBlur, 'u_tex', s.textures.bloom0, 0);
    gl.uniform2f(gl.getUniformLocation(s.programs.bloomBlur, 'u_dir'), 1/BLOOM_N, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Blur V
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.fbos.bloom0);
    bindTex(gl, s.programs.bloomBlur, 'u_tex', s.textures.bloom1, 0);
    gl.uniform2f(gl.getUniformLocation(s.programs.bloomBlur, 'u_dir'), 0, 1/BLOOM_N);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Composite → canvas
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.useProgram(s.programs.composite);
    bindTex(gl, s.programs.composite, 'u_display', s.textures.display, 0);
    bindTex(gl, s.programs.composite, 'u_bloom',   s.textures.bloom0,  1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.bindVertexArray(null);
    s.rafId = requestAnimationFrame(ts2 => renderFrame(gl, s, ts2));
  }

  useEffect(() => {
    if (!initGL()) return;
    const gl = glRef.current;
    const s  = sRef.current;

    leniaControlRef.setParams   = (inc) => { s.params = validateParams({ ...s.params, ...inc }); };
    leniaControlRef.snapParams  = (inc) => { s.params = validateParams({ ...s.params, ...inc }); }; // alias — bypasses springs in PerformanceUI
    leniaControlRef.spawnGhosts = (n)   => { seedField(gl, s, n, false); };
    leniaControlRef.getState    = ()    => ({ frameCount: s.frameCount, mass: s.mass, fps: Math.round(s.fps) });

    s.lastTime = performance.now();
    s.rafId = requestAnimationFrame(ts => renderFrame(gl, s, ts));

    return () => {
      if (s.rafId) cancelAnimationFrame(s.rafId);
      leniaControlRef.setParams = leniaControlRef.spawnGhosts = leniaControlRef.getState = null;
    };
  }, [initGL]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width  = Math.floor(window.innerWidth  * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  return (
    <canvas ref={canvasRef} style={{ position:'fixed', inset:0, width:'100vw', height:'100vh', display:'block' }} />
  );
}
