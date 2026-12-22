/**
 * A full bow of woven cloth, untied live.
 *
 * Each half is one continuous strip of cloth: from the door's edge to the knot, out and back round its loop,
 * and down its tail. Untying pulls the tail; exactly the length that leaves the loop runs into the tail, and
 * the woven pattern travels with the cloth. When the knot opens, the strips become ropes under gravity
 * (verlet integration), swing down and slip away. Everything is computed for the moment being drawn, so it
 * is smooth at whatever rate the screen runs, and sharp at any size.
 *
 * Units are CSS px with the knot at the origin (x right, y down). Without WebGL2 it draws plain ribbons in 2D.
 */

const VERT = `#version 300 es
in vec2 p; in vec2 side; in vec3 euv; in vec4 look;      // euv: px to the free end, v across, width
uniform vec2 res, org; uniform float dpr, ex; uniform vec2 off;
out vec2 vSide; out vec3 vE; out vec4 vLook;
void main() {
  vec2 q = p + side * (euv.y * 2.0 - 1.0) * ex + off;
  vec2 c = (org + q) * dpr / res * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
  vSide = side; vE = euv; vLook = look;
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vSide; in vec3 vE; in vec4 vLook;                // look: fold depth, fold phase, tilt, light
uniform sampler2D cloth; uniform float ex, dark;
out vec4 o;
const vec3 GROUND = vec3(.663, .059, .165), YELLOW = vec3(.949, .69, .16);
void main() {
  float e = vE.x, v = clamp(vE.y, 0.0, 1.0), W = vE.z;
  if (dark > 0.0) {                                       // the shadow: a soft-edged copy
    float d = min(v, 1.0 - v) * (W + 2.0 * ex);
    o = vec4(0.0, 0.0, 0.0, dark * smoothstep(0.0, 2.0 * ex, d) * smoothstep(-ex, ex, e));
    return;
  }
  float aa = fwidth(vE.y) * 1.1 + 1e-4;
  float a = smoothstep(0.0, aa, vE.y) * smoothstep(0.0, aa, 1.0 - vE.y);
  if (vLook.w > 1.5) {                                    // a thread of the fringe
    vec3 c = (vLook.y > .5 ? YELLOW * .92 : GROUND) * (vLook.w - 2.0) * (.75 + .5 * v);
    o = vec4(c * a, a); return;
  }
  // colour: the woven body, or the plain end with its fine stripes
  vec4 t = texture(cloth, vec2(e / (W * 2.0), v));
  vec3 col = t.rgb; float silk = t.a * 2.0 - 1.0;
  float q = e / W, fw = fwidth(q) + 1e-4;
  float st = abs(fract((q - .1) / .08) - .5) * .08;
  float stripe = (1.0 - smoothstep(.013 - fw, .013 + fw, st)) * step(.1, q) * step(q, .44);
  float end = 1.0 - smoothstep(.48, .5, q);
  col = mix(col, mix(GROUND, YELLOW, stripe), end); silk = mix(silk, stripe, end);
  // lengthwise folds, drifting along the cloth, over its own slight dome
  float w = 6.2832 * (1.5 * v + .15 * sin(vLook.y));
  float slope = vLook.x * 9.42 * cos(w) - .2 * (2.0 * v - 1.0) + vLook.z;
  vec3 n = normalize(vec3(-vSide * slope, 1.0));
  vec3 L = normalize(vec3(-.42, -.62, .82));
  float d = max(dot(n, L), 0.0);
  float hi = pow(max(dot(n, normalize(L + vec3(0, 0, 1))), 0.0), 26.0);
  float edge = 1.0 - .32 * (1.0 - smoothstep(0.0, .07, min(v, 1.0 - v)));    // rolls under at its edges
  col = col * (.36 + .84 * d) * edge * vLook.w + hi * (.05 + .16 * silk) * vLook.w;
  o = vec4(col * a, a);
}`;

type Pt = [number, number];
type Look = { amp?: number; tilt?: (s: number) => number; light?: (i: number, n: number) => number; width?: number; wide?: (i: number, n: number) => number };
type Strip = { v: number[]; n: number; group: 0 | 1 | 2 };

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x: number) => x * x * (3 - 2 * x);
const phase = (t: number, a: number, b: number) => ease(clamp((t - a) / (b - a)));
const length = (p: Pt[]) => p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);

/** seconds after the tap: right tail pulled, left tail pulled, the knot opens, the cloth slips off its ends */
export const UNTIE = { right: [0, 1.0], left: [0.7, 1.7], open: 1.7, slip: 2.75, end: 4.5 };

export type Ribbon = { ready: Promise<void>; resize: () => void; draw: (t: number, clock?: number) => void; dispose: () => void };

export function createRibbon(canvas: HTMLCanvasElement, opts: {
  /** the knot, in CSS px of the canvas */ origin: () => Pt;
  /** the cloth runs on to both sides of the canvas (tied round the doors) */ band: boolean;
  scale?: number;
}): Ribbon {
  const K = opts.scale ?? 1, W = 46 * K;
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true });
  const c2 = gl ? null : canvas.getContext("2d");
  let dpr = 1, cssW = 0, cssH = 0, org: Pt = [0, 0], last = 0, clock = 0;      // clock: running seconds, for the breeze

  // ---------------------------------------------------------------- the shape of the cloth, moment by moment
  // each loop lies flat: a front panel fanning out from the knot to its fold, and the back one behind it
  const loopPts = (sg: number, f: number, back: boolean): Pt[] => Array.from({ length: 31 }, (_, i) => {
    const u = i / 30, R = 122 * f;
    return [sg * (3 + R * u * (back ? 0.965 : 1)) * K, (back ? -17 * Math.sin(u * 2.2) : -5 * Math.sin(u * 2.6) + 3 * u) * f * K] as Pt;
  });
  const loop0 = 2 * 122 * K;
  // a light breeze: waves run down each tail, growing toward its end, and the loops lift and dip. `calm` (0..1)
  // stills them as a tail is pulled tight.
  const wave = (sg: number, u: number) => u * 8.6 - clock * 2.3 + sg * 0.8;
  const blowTail = (p: Pt[], sg: number, calm: number): Pt[] => p.map((q, i) => {
    const u = i / (p.length - 1), a = 11 * K * (1 - calm) * Math.pow(u, 0.75) * (1 - 0.18 * Math.sin(clock * 0.7 + sg));
    const b = p[Math.min(p.length - 1, i + 1)], c = p[Math.max(0, i - 1)], d = Math.hypot(b[0] - c[0], b[1] - c[1]) || 1;
    const w = a * Math.sin(wave(sg, u));
    return [q[0] - ((b[1] - c[1]) / d) * w, q[1] + ((b[0] - c[0]) / d) * w];
  });
  /** the crests catch the light, the hollows fall into shade */
  const ripple = (sg: number, calm: number) => (i: number, n: number) => {
    const u = i / (n - 1);
    return 1 + 0.24 * (1 - calm) * Math.min(1, u * 3) * Math.cos(wave(sg, u));
  };
  const blowLoop = (p: Pt[], sg: number, calm: number): Pt[] => p.map((q, i) => {
    const u = i / (p.length - 1);
    return [q[0], q[1] + K * (1 - calm) * u * (4.2 * Math.sin(clock * 1.6 + sg * 1.1) + 3 * Math.sin(u * 7 - clock * 2.3 + sg))];
  });
  /** gathered at the knot, full width a little way out */
  const fan = (at: number) => 0.3 + 0.7 * ease(clamp(at));
  const bez = (a: Pt, c: Pt, b: Pt, n = 48): Pt[] => Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n, m = 1 - u;
    return [m * m * a[0] + 2 * m * u * c[0] + u * u * b[0], m * m * a[1] + 2 * m * u * c[1] + u * u * b[1]];
  });
  // the tail from under the knot; `out` px of cloth have been pulled out of the loop into it
  const tailPts = (sg: number, out: number, pull: number): Pt[] => {
    const a: Pt = [sg * 6 * K, 12 * K];
    const rest = bez(a, [sg * 52 * K, 70 * K], [sg * 74 * K, 176 * K]);
    if (out < 0.01) return rest;
    const want = length(rest) + out;
    let D = want * 0.97, p = rest;
    for (let i = 0; i < 3; i++) {
      const dx = sg * (0.42 - 0.1 * pull), b: Pt = [a[0] + dx * D, a[1] + Math.sqrt(1 - dx * dx) * D];
      const s = 1 - pull;                                  // the curve is drawn straight as it is pulled
      p = bez(a, [(a[0] + b[0]) / 2 + sg * 30 * K * s, (a[1] + b[1]) / 2 - 18 * K * s], b);
      D *= want / length(p);
    }
    const k = Math.min(1, out / (40 * K));                 // leave the rest shape smoothly
    return p.map((q, i) => [rest[i][0] + (q[0] - rest[i][0]) * ease(k), rest[i][1] + (q[1] - rest[i][1]) * ease(k)]);
  };
  const tail0 = length(tailPts(1, 0, 0));
  const reach = () => Math.max(org[0], cssW - org[0]) + 14;
  const bandPts = (sg: number): Pt[] => {
    const n = Math.max(8, Math.round(reach() / (8 * K)));
    return Array.from({ length: n + 1 }, (_, i) => { const x = reach() * (1 - i / n); return [sg * x, 1.2 * Math.sin(x * 0.06)] as Pt; });
  };

  // ---------------------------------------------------------------- after the knot opens: ropes
  type Rope = { x: Float64Array; y: Float64Array; px: Float64Array; py: Float64Array; rest: number; n: number; two: boolean };
  let ropes: Rope[] = [], ropeT = 0;
  const makeRope = (path: Pt[], two: boolean): Rope => {
    const seg = 7 * K, total = length(path), n = Math.round(total / seg) + 1, rest = total / (n - 1);
    const r: Rope = { x: new Float64Array(n), y: new Float64Array(n), px: new Float64Array(n), py: new Float64Array(n), rest, n, two };
    let j = 1, acc = 0;
    for (let i = 0; i < n; i++) {
      const want = i * rest;
      while (j < path.length - 1 && acc + Math.hypot(path[j][0] - path[j - 1][0], path[j][1] - path[j - 1][1]) < want) {
        acc += Math.hypot(path[j][0] - path[j - 1][0], path[j][1] - path[j - 1][1]); j++;
      }
      const L = Math.hypot(path[j][0] - path[j - 1][0], path[j][1] - path[j - 1][1]) || 1, u = clamp((want - acc) / L);
      r.x[i] = r.px[i] = path[j - 1][0] + (path[j][0] - path[j - 1][0]) * u;
      r.y[i] = r.py[i] = path[j - 1][1] + (path[j][1] - path[j - 1][1]) * u;
    }
    return r;
  };
  const untied = (sg: number) => tailPts(sg, loop0, 1);
  const release = () => {
    ropes = opts.band
      ? [-1, 1].map((sg) => makeRope([...bandPts(sg).slice(0, -1), [sg * 5 * K, 1], ...untied(sg)], false))
      : [makeRope([...untied(-1).reverse(), [0, 0], ...untied(1)], true)];
    ropeT = UNTIE.open;
  };
  const H = 1 / 120;
  const step = (r: Rope, t: number, sg: number) => {
    const { x, y, px, py, n, rest } = r, g = 720 * Math.sqrt(K), pinned = opts.band && t < UNTIE.slip;
    for (let i = 0; i < n; i++) {
      // cloth in air: slowed across, and a wave of flutter running down it
      const fl = Math.sin(i * 0.16 - t * 7) * 170 * K * clamp((t - UNTIE.open) * 1.6);
      const vx = (x[i] - px[i]) * 0.992, vy = (y[i] - py[i]) * 0.9965;
      px[i] = x[i]; py[i] = y[i];
      x[i] += vx + fl * H * H; y[i] += vy + g * H * H;
    }
    for (let k = 0; k < 40; k++) {
      if (pinned) { x[0] = px[0] = sg * reach(); y[0] = py[0] = 1.2 * Math.sin(reach() * 0.06); }
      for (let i = 1; i < n; i++) {
        const dx = x[i] - x[i - 1], dy = y[i] - y[i - 1], d = Math.hypot(dx, dy) || 1e-6, q = ((d - rest) / d) * 0.5;
        x[i] -= dx * q; y[i] -= dy * q; x[i - 1] += dx * q; y[i - 1] += dy * q;
      }
      if (k % 4 === 0) for (let i = 2; i < n; i++) {        // cloth doesn't crease to a point
        const dx = x[i] - x[i - 2], dy = y[i] - y[i - 2], d = Math.hypot(dx, dy) || 1e-6, min = rest * 1.86;
        if (d < min) { const q = ((d - min) / d) * 0.25; x[i] -= dx * q; y[i] -= dy * q; x[i - 2] += dx * q; y[i - 2] += dy * q; }
      }
    }
  };

  // ---------------------------------------------------------------- strips of triangles along a centre line
  /** e0: cloth length left to the free end at the first point; it falls along the path */
  const strip = (pts: Pt[], e0: number, group: 0 | 1 | 2, look: Look = {}): Strip => {
    const n = pts.length, v: number[] = [], w0 = look.width ?? W;
    const tan = pts.map((_, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / d, (b[1] - a[1]) / d] as Pt;
    });
    let s = 0;
    for (let i = 0; i < n; i++) {
      if (i) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      let k = 0;                                            // how sharply it turns here: it bunches up
      for (let j = Math.max(1, i - 2); j <= Math.min(n - 2, i + 2); j++) {
        const cr = tan[j - 1][0] * tan[j + 1][1] - tan[j - 1][1] * tan[j + 1][0];
        k += Math.abs(cr) / (Math.hypot(pts[j + 1][0] - pts[j - 1][0], pts[j + 1][1] - pts[j - 1][1]) || 1) / 5;
      }
      const bunch = clamp(k * w0 * 0.7), e = e0 - s;
      const tilt = 0.16 * Math.sin(e / (34 * K) + 1.3) + (look.tilt?.(e) ?? 0);
      const w = w0 * (look.wide?.(i, n) ?? 1) * (1 - 0.34 * bunch) * Math.cos(Math.min(1.25, Math.abs(tilt) * 0.9)) * (e < 30 * K && e > -1 ? 1.06 : 1);
      const sx = -tan[i][1], sy = tan[i][0], amp = (look.amp ?? 0.03) + 0.11 * bunch + 0.1 * (1 - (look.wide?.(i, n) ?? 1)), light = look.light?.(i, n) ?? 1;
      for (const u of [0, 1]) v.push(pts[i][0] + sx * w * (u - 0.5), pts[i][1] + sy * w * (u - 0.5), sx, sy, e, u, w0, amp, e / (50 * K), tilt * 0.55, light);
    }
    return { v, n: n * 2, group };
  };
  const fringe = (p: Pt, dir: Pt, t: number, group: 0 | 1 | 2): Strip[] => Array.from({ length: 9 }, (_, g) => {
    const o = ((g + 0.5) / 9 - 0.5) * W * 0.96, L = (15 + 2.5 * Math.sin(g * 2.4)) * K, bend = (0.12 * Math.sin(g * 1.7) + 0.1 * Math.sin(t * 5 + g)) * L;
    const v: number[] = [];
    for (let i = 0; i <= 5; i++) {
      const u = i / 5, x = p[0] - dir[1] * (o + bend * u * u) + dir[0] * (L * u - 1), y = p[1] + dir[0] * (o + bend * u * u) + dir[1] * (L * u - 1);
      for (const q of [0, 1]) v.push(x - dir[1] * (q - 0.5) * 2.1 * K, y + dir[0] * (q - 0.5) * 2.1 * K, -dir[1], dir[0], 40, q, 2.1 * K, 0, g % 3 === 1 ? 1 : 0, 0, 2.85 - 0.25 * u);
    }
    return { v, n: 12, group };
  });
  const endDir = (p: Pt[]): Pt => {
    const a = p[p.length - 4], b = p[p.length - 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  };

  const build = (t: number): Strip[] => {
    const out: Strip[] = [];
    const nearKnot = (len: number) => (i: number, n: number) => 1 - 0.5 * Math.exp(-Math.pow(Math.min(i, len > 0 ? 1e9 : n - 1 - i) / 3.2, 2));
    if (t < UNTIE.open) {
      const pull = { 1: phase(t, UNTIE.right[0], UNTIE.right[1]), [-1]: phase(t, UNTIE.left[0], UNTIE.left[1]) } as Record<number, number>;
      const loops: Strip[] = [];
      if (opts.band) for (const sg of [-1, 1]) {
        const b = bandPts(sg);
        out.push(strip([...b.slice(0, -1), [sg * 5 * K, 1]], tail0 + loop0 + length(b), 0, { light: nearKnot(0) }));
      }
      for (const sg of [-1, 1]) {
        const calm = pull[sg], f = 1 - calm, left = loop0 * f, tp = blowTail(tailPts(sg, loop0 - left, calm), sg, calm), T = length(tp);
        const knotShade = nearKnot(1), lit = ripple(sg, calm);
        out.push(strip(tp, T, 0, { light: (i, n) => knotShade(i, n) * lit(i, n), tilt: (e) => 0.34 * f * Math.sin(wave(sg, 1 - e / T) + 1.1), wide: (i, n) => fan((i / n) * T / (62 * K)) }), ...fringe(tp[tp.length - 1], endDir(tp), t, 0));
        if (f > 0.03) {
          const fold = (i: number, n: number) => 1 - 0.38 * Math.pow(clamp((i / n - 0.86) / 0.14), 2) - 0.45 * Math.exp(-Math.pow(i / 5, 2));
          const wide = (i: number, n: number) => fan((i / n) / 0.8) * (0.7 + 0.3 * f) * 1.36;
          loops.push(strip(blowLoop(loopPts(sg, f, true), sg, calm), T + left, 1, { light: (i, n) => 0.62 * fold(i, n), wide: (i, n) => wide(i, n) * 0.94 }));
          loops.push(strip(blowLoop(loopPts(sg, f, false), sg, calm), T + left / 2, 1, { light: (i, n) => fold(i, n) * (1 + 0.13 * f * Math.cos((i / n) * 7 - clock * 2.3 + sg)), wide, amp: 0.045 }));
        }
      }
      out.push(...loops);
      out.push(...knot(0, 0, 1 + 0.12 * Math.max(pull[1], pull[-1]), 1, t));
    } else {
      if (!ropes.length || t < ropeT) release();
      while (ropeT + H <= t) { ropes.forEach((r, i) => step(r, ropeT, i ? 1 : -1)); ropeT += H; }
      const k = 1 - phase(t, UNTIE.open, UNTIE.open + 0.32), fall = clamp((t - UNTIE.open) * 1.5);
      for (const r of ropes) {
        const p = Array.from({ length: r.n }, (_, i) => [r.x[i], r.y[i]] as Pt), L = (r.n - 1) * r.rest;
        const tilt = (e: number) => fall * 0.5 * Math.sin(e / (62 * K) - t * 5.5);
        if (r.two) {                                        // one cloth, both ends free
          const m = r.n >> 1;
          const soft = 1 - k, wide = (i: number) => soft + (1 - soft) * fan((i * r.rest) / (62 * K));
          out.push(strip(p.slice(0, m + 1).reverse(), L / 2, 0, { tilt, wide }), strip(p.slice(m), L / 2, 0, { tilt, wide }));
          out.push(...fringe(p[0], endDir([...p].reverse()), t, 0));
        } else out.push(strip(p, L, 0, { tilt }));
        out.push(...fringe(p[r.n - 1], endDir(p), t, 0));
      }
      // the turn of cloth that was the knot opens out and goes with it
      if (k > 0.03) out.push(...knot(0, (1 - k) * 26 * K, 1.12 + 0.5 * (1 - k), k, t));
    }
    return out;
  };
  const knot = (x: number, y: number, wide: number, tall: number, t: number): Strip[] => {
    const p: Pt[] = Array.from({ length: 21 }, (_, i) => { const u = i / 20; return [x + 1.2 * K * Math.sin(u * 6), y + (-25 + 50 * u) * K * tall]; });
    return [strip(p, 400 * K, 2, { width: 31 * K * wide, amp: 0.05, light: (i) => 1.08 - 0.62 * Math.pow(Math.abs(i / 10 - 1), 3) + 0 * t })];
  };

  // ---------------------------------------------------------------- drawing
  let prog: WebGLProgram | null = null, buf: WebGLBuffer | null = null, tex: WebGLTexture | null = null;
  const U: Record<string, WebGLUniformLocation | null> = {};
  if (gl) {
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error("ribbon: " + gl.getShaderInfoLog(s));
      return s;
    };
    prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog); gl.useProgram(prog);
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    let at = 0;
    for (const [name, size] of [["p", 2], ["side", 2], ["euv", 3], ["look", 4]] as const) {
      const l = gl.getAttribLocation(prog, name);
      gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 44, at); at += size * 4;
    }
    for (const n of ["res", "org", "dpr", "ex", "off", "dark"]) U[n] = gl.getUniformLocation(prog, n);
    gl.enable(gl.BLEND);
  }
  const ready = (async () => {
    if (!gl) return;
    const blob = await fetch("/art/bow-strip.webp").then((r) => r.blob());
    const im = await createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); im.close();
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const an = gl.getExtension("EXT_texture_filter_anisotropic");
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    draw(last);
  })();

  function draw(t: number, now = clock) {
    last = t; clock = now;
    if (!cssW) return;
    const strips = t >= UNTIE.end ? [] : build(t);
    if (gl && prog) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (!tex || !strips.length) return;
      const data = new Float32Array(strips.reduce((s, q) => s + q.v.length, 0));
      let o = 0;
      const first = strips.map((q) => { const f = o / 11; data.set(q.v, o); o += q.v.length; return f; });
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.uniform2f(U.res, canvas.width, canvas.height); gl.uniform2f(U.org, org[0], org[1]); gl.uniform1f(U.dpr, dpr);
      const pass = (group: number | null, dark: number, ex: number, dx: number, dy: number) => {
        gl.uniform1f(U.dark, dark); gl.uniform1f(U.ex, ex * K); gl.uniform2f(U.off, dx * K, dy * K);
        strips.forEach((q, i) => { if (group === null || q.group === group) gl.drawArrays(gl.TRIANGLE_STRIP, first[i], q.n); });
      };
      // one soft shadow of the whole bow on the cloth behind (MAX: overlaps never add up)
      gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
      pass(null, 0.4, 7, 6, 10);
      gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      pass(0, 0, 0, 0, 0);
      pass(1, 0.3, 3, 1.5, 3); pass(1, 0, 0, 0, 0);         // loops, with their shadow on the cloth beneath
      pass(2, 0.4, 3, 1, 3); pass(2, 0, 0, 0, 0);           // the knot
    } else if (c2) {
      c2.setTransform(dpr, 0, 0, dpr, org[0] * dpr, org[1] * dpr);
      c2.clearRect(-org[0], -org[1], cssW, cssH);
      for (const q of strips) {
        const L = 11, side = (u: number) => { for (let i = 0; i < q.n / 2; i++) { const k = (i * 2 + u) * L; c2.lineTo(q.v[k], q.v[k + 1]); } };
        c2.beginPath(); side(0);
        for (let i = q.n / 2 - 1; i >= 0; i--) { const k = (i * 2 + 1) * L; c2.lineTo(q.v[k], q.v[k + 1]); }
        c2.fillStyle = "#e9a01c"; c2.fill();
        if (q.v[6] > 5) { c2.strokeStyle = "#a90f2a"; c2.lineWidth = 1.5; c2.stroke(); }
      }
    }
  }
  const resize = () => {
    cssW = canvas.clientWidth; cssH = canvas.clientHeight; org = opts.origin();
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    draw(last);
  };
  return {
    ready, resize, draw,
    dispose: () => { if (gl) { gl.deleteTexture(tex); gl.deleteBuffer(buf); gl.deleteProgram(prog); } },
  };
}
