import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { Material } from '@babylonjs/core/Materials/material.js';

export type RGB = readonly [number, number, number];
export type P3 = readonly [number, number, number];

export function hex(s: string): RGB {
  const m = /^#?([0-9a-f]{6})$/i.exec(s.trim());
  const n = m ? parseInt(m[1], 16) : 0x9a8a72;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const shade = (c: RGB, k: number): RGB => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
export function hsl(h: number, s: number, l: number): RGB {
  const f = (n: number): number => {
    const k = (n + h * 12) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
}

/** Small seeded generator. Cosmetic choices must be the same on every visit. */
export function rng(seed: number): () => number {
  let a = (Math.floor(seed) ^ 0x9e3779b9) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function seedOf(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}
export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const ICO: { v: P3[]; f: [number, number, number][] } = (() => {
  const t = (1 + Math.sqrt(5)) / 2;
  const raw: P3[] = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
  const v: P3[] = raw.map((p) => { const l = Math.hypot(...p); return [p[0] / l, p[1] / l, p[2] / l]; });
  const f: [number, number, number][] = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  return { v, f };
})();
const ICO2 = (() => {
  const v: P3[] = [...ICO.v];
  const mid = new Map<string, number>();
  const half = (a: number, b: number): number => {
    const k = a < b ? `${a}:${b}` : `${b}:${a}`;
    const got = mid.get(k);
    if (got !== undefined) return got;
    const p: P3 = [(v[a][0] + v[b][0]) / 2, (v[a][1] + v[b][1]) / 2, (v[a][2] + v[b][2]) / 2];
    const l = Math.hypot(...p);
    v.push([p[0] / l, p[1] / l, p[2] / l]);
    mid.set(k, v.length - 1);
    return v.length - 1;
  };
  const f: [number, number, number][] = [];
  for (const [a, b, c] of ICO.f) {
    const x = half(a, b), y = half(b, c), z = half(c, a);
    f.push([a, x, z], [x, b, y], [z, y, c], [x, y, z]);
  }
  return { v, f };
})();

/** Sizes at which a mesh can be cut short, and how many indices are left at each. */
const CUTS = [0.32, 0.22, 0.16, 0.12, 0.09, 0.066, 0.05, 0.037, 0.027, 0.02, 0.015, 0.011, 0.008];
const details = new WeakMap<Mesh | VertexData, Uint32Array>();

/** Puts large triangles first, so that a distant mesh can leave out its smallest ones by drawing fewer indices. */
export function bySize(d: VertexData, sizes: ArrayLike<number>): void {
  const idx = d.indices as Uint16Array | Uint32Array;
  const n = sizes.length, at = new Uint32Array(CUTS.length + 2), rank = new Uint8Array(n);
  for (let i = 0; i < n; i++) { let k = 0; while (k < CUTS.length && sizes[i] < CUTS[k]) k++; rank[i] = k; at[k + 1] += 3; }
  for (let k = 1; k < at.length; k++) at[k] += at[k - 1];
  details.set(d, at.slice(1, CUTS.length + 1));
  const from = idx.slice();
  for (let i = 0; i < n; i++) { const o = at[rank[i]]; at[rank[i]] += 3; idx[o] = from[i * 3]; idx[o + 1] = from[i * 3 + 1]; idx[o + 2] = from[i * 3 + 2]; }
}
/** One byte for every number is enough for colours, normals and weights, and much less to fetch for each vertex. */
export function pack(m: Mesh, kind: string, from: ArrayLike<number>, size: 3 | 4, scale: number): void {
  const n = from.length / size, out = scale === 127 ? new Int8Array(n * 4) : new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) out[i * 4 + k] = Math.round(clamp(from[i * size + k] * scale, scale === 127 ? -127 : 0, scale === 127 ? 127 : 255));
  if (kind === VertexBuffer.MatricesWeightsKind) for (let i = 0; i < n; i++) {
    // Weights that no longer add up to one would pull the skin towards the ground.
    let top = i * 4, sum = 0;
    for (let k = 0; k < 4; k++) { sum += out[i * 4 + k]; if (out[i * 4 + k] > out[top]) top = i * 4 + k; }
    out[top] += 255 - sum;
  }
  m.setVerticesBuffer(new VertexBuffer(m.getEngine(), out, kind, { size, stride: 4, type: scale === 127 ? VertexBuffer.BYTE : VertexBuffer.UNSIGNED_BYTE, normalized: scale !== 1, useBytes: true }));
}
/** Gives a mesh its shape together with what is known about sizes. */
export function shape(m: Mesh, d: VertexData): void {
  const { colors, normals, matricesIndices, matricesWeights } = d;
  d.colors = d.normals = d.matricesIndices = d.matricesWeights = null;
  d.applyToMesh(m, false);
  Object.assign(d, { colors, normals, matricesIndices, matricesWeights });
  if (normals) pack(m, VertexBuffer.NormalKind, normals, 3, 127);
  if (colors) pack(m, VertexBuffer.ColorKind, colors, 4, 255);
  if (matricesIndices) pack(m, VertexBuffer.MatricesIndicesKind, matricesIndices, 4, 1);
  if (matricesWeights) pack(m, VertexBuffer.MatricesWeightsKind, matricesWeights, 4, 255);
  const at = details.get(d);
  if (at) details.set(m, at);
}
/** Leaves out whatever is smaller than this many metres. Tells whether anything changed. */
export function detail(m: Mesh, least: number): boolean {
  const at = details.get(m), s = m.subMeshes?.[0];
  if (!at || !s) return false;
  let k = 0;
  while (k < CUTS.length && CUTS[k] > least) k++;
  const n = k === CUTS.length ? m.getTotalIndices() : at[k];
  if (s.indexCount === n) return false;
  s.indexCount = n;
  return true;
}

/**
 * Collects flat-shaded coloured triangles under a transform stack.
 * Faces are given counter-clockwise seen from outside. The alpha channel carries exposure to the sky,
 * which the world material uses for rain and snow; it is never transparency.
 */
export class Geo {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  idx: number[] = [];
  /** Smallest extent of every triangle, or of the round piece it belongs to. */
  size: number[] = [];
  private piece = 0;
  /** Exposure to weather of what is added next, 0 under a roof. */
  ex = 1;
  private m: number[] = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  private stack: number[][] = [];

  get empty(): boolean { return this.idx.length === 0; }
  get triangles(): number { return this.idx.length / 3; }

  push(): this { this.stack.push(this.m.slice()); return this; }
  pop(): this { const m = this.stack.pop(); if (m) this.m = m; return this; }
  private mul(b: number[]): this {
    const a = this.m;
    const o = new Array<number>(12);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0);
      }
    }
    this.m = o;
    return this;
  }
  move(x: number, y: number, z: number): this { return this.mul([1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]); }
  scale(x: number, y = x, z = x): this { return this.mul([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0]); }
  rotX(a: number): this { const c = Math.cos(a), s = Math.sin(a); return this.mul([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]); }
  rotY(a: number): this { const c = Math.cos(a), s = Math.sin(a); return this.mul([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]); }
  rotZ(a: number): this { const c = Math.cos(a), s = Math.sin(a); return this.mul([c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]); }
  /** Local axes given as columns, plus an origin. */
  basis(x: P3, y: P3, z: P3, o: P3): this {
    return this.mul([x[0], y[0], z[0], o[0], x[1], y[1], z[1], o[1], x[2], y[2], z[2], o[2]]);
  }

  private vert(p: P3, n: P3, c: RGB): number {
    const m = this.m;
    this.pos.push(
      m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3],
      m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7],
      m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11],
    );
    this.nor.push(n[0], n[1], n[2]);
    this.col.push(c[0], c[1], c[2], this.ex);
    return this.pos.length / 3 - 1;
  }

  /** Any planar convex polygon. */
  poly(pts: readonly P3[], c: RGB | readonly RGB[]): this {
    const m = this.m;
    const w = pts.map((p): P3 => [
      m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[4] * p[0] + m[5] * p[1] + m[6] * p[2], m[8] * p[0] + m[9] * p[1] + m[10] * p[2],
    ]);
    const det = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[1] * (m[4] * m[10] - m[6] * m[8]) + m[2] * (m[4] * m[9] - m[5] * m[8]);
    // Newell's method copes with nearly collinear corners.
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < w.length; i++) {
      const a = w[i], b = w[(i + 1) % w.length];
      nx += (a[1] - b[1]) * (a[2] + b[2]);
      ny += (a[2] - b[2]) * (a[0] + b[0]);
      nz += (a[0] - b[0]) * (a[1] + b[1]);
    }
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-10) return this;
    const s = det < 0 ? -1 / l : 1 / l;
    const n: P3 = [nx * s, ny * s, nz * s];
    const per = Array.isArray(c[0]) ? (c as readonly RGB[]) : null;
    const base = pts.map((p, i) => this.vert(p, n, per ? per[i % per.length] : (c as RGB)));
    let long = 1e-6;
    for (let i = 0; i < w.length; i++) { const a = w[i], b = w[(i + 1) % w.length]; long = Math.max(long, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); }
    const size = Math.max((w.length === 3 ? l : l / 2) / long, this.piece * Math.cbrt(Math.abs(det)));
    for (let i = 1; i + 1 < base.length; i++) {
      // Babylon's front faces run clockwise around the normal.
      if (det < 0) this.idx.push(base[0], base[i], base[i + 1]);
      else this.idx.push(base[0], base[i + 1], base[i]);
      this.size.push(size);
    }
    return this;
  }
  tri(a: P3, b: P3, c: P3, col: RGB | readonly RGB[]): this { return this.poly([a, b, c], col); }
  quad(a: P3, b: P3, c: P3, d: P3, col: RGB | readonly RGB[]): this { return this.poly([a, b, c, d], col); }
  /** Visible from both sides, for leaves and cloth. */
  leaf(pts: readonly P3[], c: RGB | readonly RGB[], back?: RGB): this {
    this.poly(pts, c);
    const per = Array.isArray(c[0]) ? [...(c as readonly RGB[])].reverse() : (back ?? (c as RGB));
    return this.poly([...pts].reverse(), per);
  }

  /** Axis-aligned box by centre and size. Skip letters drop faces: x X y Y z Z (lower case is the negative side). */
  box(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, c: RGB, skip = '', ends?: RGB): this {
    const x = sx / 2, y = sy / 2, z = sz / 2;
    const p = (i: number, j: number, k: number): P3 => [cx + i * x, cy + j * y, cz + k * z];
    if (!skip.includes('Y')) this.quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), c);
    if (!skip.includes('y')) this.quad(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1), c);
    if (!skip.includes('Z')) this.quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), c);
    if (!skip.includes('z')) this.quad(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1), c);
    if (!skip.includes('X')) this.quad(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), ends ?? c);
    if (!skip.includes('x')) this.quad(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1), ends ?? c);
    return this;
  }

  /** Points along a segment as a frame with local x on the segment. */
  private along(a: P3, b: P3): number {
    const d: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = Math.hypot(...d) || 1e-6;
    const x: P3 = [d[0] / l, d[1] / l, d[2] / l];
    const ref: P3 = Math.abs(x[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0];
    let z: P3 = [x[1] * ref[2] - x[2] * ref[1], x[2] * ref[0] - x[0] * ref[2], x[0] * ref[1] - x[1] * ref[0]];
    const zl = Math.hypot(...z);
    z = [z[0] / zl, z[1] / zl, z[2] / zl];
    const y: P3 = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    this.basis(x, y, z, a);
    return l;
  }
  /** Squared timber from a to b. h is the vertical face, w the horizontal one. */
  beam(a: P3, b: P3, w: number, h: number, c: RGB, ends?: RGB): this {
    this.push();
    const l = this.along(a, b);
    this.box(l / 2, 0, 0, l, h, w, c, '', ends);
    return this.pop();
  }
  /** Round bar from a to b. */
  rod(a: P3, b: P3, r0: number, r1: number, seg: number, c: RGB, cap?: RGB): this {
    this.push();
    const l = this.along(a, b);
    // cylinder() grows along +y; turn it onto +x with a proper rotation.
    this.basis([0, 0, 1], [1, 0, 0], [0, 1, 0], [0, 0, 0]);
    this.cylinder(0, 0, 0, r0, r1, l, seg, c, cap ?? c);
    return this.pop();
  }

  /** Frustum standing on (x, y, z). A null cap leaves that end open. */
  cylinder(x: number, y: number, z: number, r0: number, r1: number, h: number, seg: number, c: RGB, cap: RGB | null = c, turn = 0): this {
    const a = (i: number): number => turn + (i / seg) * Math.PI * 2;
    // Increasing angle runs from +x towards -z, which is counter-clockwise seen from above.
    const p = (i: number, r: number, yy: number): P3 => [x + Math.cos(a(i)) * r, yy, z - Math.sin(a(i)) * r];
    this.piece = Math.min(Math.max(r0, r1) * 2, h);
    for (let i = 0; i < seg; i++) {
      if (r1 < 1e-5) this.tri(p(i, r0, y), p(i + 1, r0, y), [x, y + h, z], c);
      else if (r0 < 1e-5) this.tri([x, y, z], p(i + 1, r1, y + h), p(i, r1, y + h), c);
      else this.quad(p(i, r0, y), p(i + 1, r0, y), p(i + 1, r1, y + h), p(i, r1, y + h), c);
    }
    if (cap) {
      const ring = Array.from({ length: seg }, (_, i) => i);
      if (r1 > 1e-5) this.poly(ring.map((i) => p(i, r1, y + h)), cap);
      if (r0 > 1e-5) this.poly([...ring].reverse().map((i) => p(i, r0, y)), cap);
    }
    this.piece = 0;
    return this;
  }

  /** Profile of [radius, y] from bottom to top, turned about the y axis. */
  lathe(profile: readonly (readonly [number, number])[], seg: number, c: RGB | readonly RGB[], inside = false): this {
    const per = Array.isArray(c[0]) ? (c as readonly RGB[]) : null;
    this.piece = Math.min(Math.max(...profile.map((q) => q[0])) * 2, Math.max(...profile.map((q) => q[1])) - Math.min(...profile.map((q) => q[1])));
    for (let k = 0; k + 1 < profile.length; k++) {
      const [r0, y0] = profile[k], [r1, y1] = profile[k + 1];
      const cc = per ? per[Math.min(k, per.length - 1)] : (c as RGB);
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2;
        const pts: P3[] = [];
        if (r0 > 1e-5) pts.push([Math.cos(a) * r0, y0, -Math.sin(a) * r0], [Math.cos(b) * r0, y0, -Math.sin(b) * r0]);
        else pts.push([0, y0, 0]);
        if (r1 > 1e-5) pts.push([Math.cos(b) * r1, y1, -Math.sin(b) * r1], [Math.cos(a) * r1, y1, -Math.sin(a) * r1]);
        else pts.push([0, y1, 0]);
        if (pts.length >= 3) this.poly(inside ? pts.reverse() : pts, cc);
      }
    }
    this.piece = 0;
    return this;
  }

  /** Boulder cut by random planes, so that it reads as split stone and not as a ball. */
  rock(x: number, y: number, z: number, sx: number, sy: number, sz: number, seed: number, c: RGB, moss?: RGB, mossy = 0.3, coarse = false): this {
    const r = rng(seed), src = coarse ? ICO : ICO2;
    this.piece = Math.min(sx, sy, sz) * 2;
    const cuts = Array.from({ length: 11 }, () => {
      const a = r() * Math.PI * 2, u = r() * 1.7 - 0.7, k = Math.sqrt(Math.max(0, 1 - u * u));
      return [Math.cos(a) * k, u, Math.sin(a) * k, 0.62 + r() * 0.28] as const;
    });
    const v = src.v.map((q): P3 => {
      let [a, b, d] = q;
      for (const [nx, ny, nz, off] of cuts) {
        const over = a * nx + b * ny + d * nz - off;
        if (over > 0) { a -= nx * over; b -= ny * over; d -= nz * over; }
      }
      return [x + a * sx, y + b * sy, z + d * sz];
    });
    for (const [a, b, d] of src.f) {
      const up = (v[a][1] + v[b][1] + v[d][1]) / 3 - y;
      const k = 0.9 + r() * 0.2;
      let cc = shade(c, k);
      if (moss && up > sy * 0.25 && r() < mossy) cc = mix(cc, moss, 0.75);
      this.tri(v[a], v[b], v[d], cc);
    }
    this.piece = 0;
    return this;
  }

  /** Lumpy leafy mass. */
  blob(x: number, y: number, z: number, sx: number, sy: number, sz: number, seed: number, c: RGB, top: RGB, rough = 0.22, fine = false): this {
    const r = rng(seed);
    const src = fine ? ICO2 : ICO;
    this.piece = Math.min(sx, sy, sz) * 2;
    const v = src.v.map((q): P3 => { const k = 1 - rough + r() * rough * 2; return [x + q[0] * sx * k, y + q[1] * sy * k, z + q[2] * sz * k]; });
    for (const [a, b, d] of src.f) {
      const u = clamp(((v[a][1] + v[b][1] + v[d][1]) / 3 - y) / sy * 0.5 + 0.5, 0, 1);
      this.tri(v[a], v[b], v[d], shade(mix(c, top, u), 0.93 + r() * 0.14));
    }
    this.piece = 0;
    return this;
  }

  data(): VertexData {
    const d = new VertexData();
    d.positions = new Float32Array(this.pos);
    d.normals = new Float32Array(this.nor);
    d.colors = new Float32Array(this.col);
    d.indices = this.pos.length / 3 > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx);
    return d;
  }
  /** Takes over everything already built in another one, as it stands. */
  join(o: Geo): this {
    const base = this.pos.length / 3;
    for (const v of o.pos) this.pos.push(v);
    for (const v of o.nor) this.nor.push(v);
    for (const v of o.col) this.col.push(v);
    for (const i of o.idx) this.idx.push(i + base);
    for (const v of o.size) this.size.push(v);
    return this;
  }

  mesh(name: string, scene: Scene, mat: Material): Mesh {
    const m = new Mesh(name, scene);
    if (!this.empty) {
      const d = this.data();
      if (this.triangles > 60) bySize(d, this.size);
      shape(m, d);
    }
    m.material = mat;
    m.isPickable = false;
    // Alpha is exposure, not transparency.
    m.hasVertexAlpha = false;
    return m;
  }
}
