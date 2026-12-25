import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import type { Scene } from '@babylonjs/core/scene.js';
import { CHUNK_SIZE, CHUNK_STEP, CHUNK_VERTS } from '../../../shared/units.ts';
import { COVER, type TerrainChunk } from '../../../shared/scene.ts';
import { ApiError, get } from '../net/api.ts';
import { clamp, hex, lerp, mix, pack, rng, shade, shape, type RGB } from './geo.ts';
import { beyond } from '../../../shared/beyond.ts';
import { deepGround } from '../../../shared/deeps.ts';
import { huesAt } from './beyond.ts';
import type { Growth } from '../../../shared/wide.ts';
import type { Land } from './land.ts';
import type { Materials } from './materials.ts';

export interface Chunk {
  key: string;
  cx: number;
  cz: number;
  rev: number;
  heights: Float32Array;
  cover: Uint8Array;
  mesh: Mesh | null;
  lod: number;
  /** Lowest and highest ground, for water and culling. */
  min: number;
  max: number;
  /** Only on endless land: ground and stone in the colours of its climate, true directions, and the surface of its waters. */
  tone?: Float32Array; stone?: Float32Array; up?: Float32Array; level?: Float32Array | null;
  /** Where a way from long ago lies, whatever was laid over it since. */ old?: Uint8Array;
  lid?: Mesh;
}

const V = CHUNK_VERTS;
const N = V - 1;

export const COVER_COLOR: Record<number, RGB> = {
  [COVER.sea]: hex('#b9a780'),
  [COVER.sand]: hex('#e2c391'),
  [COVER.grass]: hex('#7c8b42'),
  [COVER.forest]: hex('#67743c'),
  [COVER.path]: hex('#a08c72'),
  [COVER.soil]: hex('#6b4a35'),
  [COVER.rock]: hex('#8f8f8a'),
  [COVER.clay]: hex('#b0714a'),
  [COVER.meadow]: hex('#889447'),
  [COVER.floor]: hex('#9a8468'),
};
const ROCK = hex('#8b8a84');
const DEEP = hex('#4f7a72');
/** Covers that the ground shader draws itself, with an edge of its own. */
const LAID = new Set<number>([COVER.path, COVER.soil]);
/** Colours reach this many cells into each other. */
const REACH = 3;

function decode(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export class Terrain {
  chunks = new Map<string, Chunk>();
  /** Bumped whenever the set of chunks or their shape changes. */
  version = 0;
  /** Chunk radius drawn around the focus. */
  radius = 6;
  /** Whether this world has a land of the dead, which has colours of its own. */
  beyond = false;
  /** Rooms below the ground, which lie on ground of their own. */
  under: { has(x: number, z: number): boolean } | null = null;
  /** Endless land makes its squares itself, all but the changed ones. */
  land: Land | null = null;
  /** Told what grows wild on a new square, and which of it is gone. */
  grown: (c: Chunk, plants: readonly Growth[], bare: readonly number[]) => void = () => {};
  /** Told of rock that keeps the sun out. */
  roofed: (m: Mesh, on: boolean) => void = () => {};
  /** Squares that are made and wait for their turn to be drawn. */
  private ready: (() => void)[] = [];
  private scene: Scene;
  private mats: Materials;
  private pending = new Map<string, AbortController>();
  private refused = new Map<string, number>();
  private stale = new Set<string>();
  /** Chunks whose neighbour came or changed after them, so that their border is drawn again. */
  private ragged = new Set<string>();
  private epoch = 0;
  private fx = 0;
  private fz = 0;
  private changed: (c: Chunk) => void;
  private dropped: (c: Chunk) => void;

  constructor(scene: Scene, mats: Materials, changed: (c: Chunk) => void, dropped: (c: Chunk) => void) {
    this.scene = scene;
    this.mats = mats;
    this.changed = changed;
    this.dropped = dropped;
  }

  clear(): void {
    this.epoch++;
    for (const a of this.pending.values()) a.abort();
    this.pending.clear();
    this.ready = [];
    this.refused.clear();
    this.stale.clear();
    this.ragged.clear();
    for (const c of this.chunks.values()) { this.dropped(c); this.bare(c); }
    this.chunks.clear();
    this.version++;
  }

  invalidate(list: [number, number][]): void {
    for (const [cx, cz] of list) {
      const k = `${cx},${cz}`;
      this.land?.changed.add(k);
      this.refused.delete(k);
      // A reply already on its way may predate the change.
      this.pending.get(k)?.abort();
      this.pending.delete(k);
      if (this.chunks.has(k)) this.stale.add(k);
    }
  }

  update(x: number, z: number): void {
    this.fx = x;
    this.fz = z;
    const ox = Math.floor(x / CHUNK_SIZE), oz = Math.floor(z / CHUNK_SIZE);
    const r = this.radius;
    for (const c of this.chunks.values()) {
      const d = Math.max(Math.abs(c.cx - ox), Math.abs(c.cz - oz));
      // A place below brings its own floor, sometimes after the land was asked for.
      if (d > r + 2 || this.under?.has((c.cx + 0.5) * CHUNK_SIZE, (c.cz + 0.5) * CHUNK_SIZE)) { this.drop(c); continue; }
      // One chunk of slack keeps the level from flickering at a boundary.
      const near = this.reach(c.cx, c.cz);
      const want = c.lod === 1 ? (near > 230 ? 2 : 1) : near < 190 ? 1 : 2;
      if (want !== c.lod) this.build(c, want);
    }
    let few = 5;
    for (const k of this.ragged) {
      if (few-- === 0) break;
      this.ragged.delete(k);
      const c = this.chunks.get(k);
      if (c) this.build(c, c.lod);
    }
    const most = this.land ? 10 : 6;
    if (this.pending.size >= most) return;
    const want: [number, number, number][] = [];
    const now = Date.now();
    for (let j = -r; j <= r; j++) {
      for (let i = -r; i <= r; i++) {
        if (i * i + j * j > (r + 0.5) * (r + 0.5)) continue;
        const cx = ox + i, cz = oz + j, k = `${cx},${cz}`;
        if (this.pending.has(k) || this.under?.has((cx + 0.5) * CHUNK_SIZE, (cz + 0.5) * CHUNK_SIZE)) continue;
        if (this.chunks.has(k) && !this.stale.has(k)) continue;
        if ((this.refused.get(k) ?? 0) > now) continue;
        want.push([this.reach(cx, cz) - (this.stale.has(k) ? 100 : 0), cx, cz]);
      }
    }
    want.sort((a, b) => a[0] - b[0]);
    for (const [, cx, cz] of want.slice(0, most - this.pending.size)) void (this.land && !(this.beyond && beyond((cx + 0.5) * CHUNK_SIZE, (cz + 0.5) * CHUNK_SIZE)) ? this.make(this.land, cx, cz) : this.load(cx, cz));
  }

  private reach(cx: number, cz: number): number {
    return Math.hypot((cx + 0.5) * CHUNK_SIZE - this.fx, (cz + 0.5) * CHUNK_SIZE - this.fz);
  }

  private bare(c: Chunk): void { c.mesh?.dispose(); if (c.lid) { this.roofed(c.lid, false); c.lid.dispose(); } }
  private drop(c: Chunk): void {
    this.dropped(c);
    this.bare(c);
    this.chunks.delete(c.key);
    this.stale.delete(c.key);
    this.version++;
  }

  private async load(cx: number, cz: number): Promise<void> {
    const key = `${cx},${cz}`;
    const ctl = new AbortController();
    const epoch = this.epoch;
    this.pending.set(key, ctl);
    try {
      const t = await get<TerrainChunk>(`/api/terrain/${cx}/${cz}`, ctl.signal);
      if (epoch !== this.epoch || this.pending.get(key) !== ctl) return;
      const old = this.chunks.get(key);
      this.stale.delete(key);
      if (old && old.rev === t.rev) return;
      const bytes = decode(t.heights);
      const heights = new Float32Array(bytes.buffer, 0, Math.min(V * V, bytes.byteLength >> 2));
      const cover = decode(t.cover);
      if (heights.length < V * V || cover.length < V * V) return;
      let min = Infinity, max = -Infinity;
      for (const h of heights) { if (h < min) min = h; if (h > max) max = h; }
      if (old) { this.dropped(old); old.mesh?.dispose(); }
      const c: Chunk = { key, cx, cz, rev: t.rev, heights, cover, mesh: null, lod: 0, min, max };
      this.chunks.set(key, c);
      this.build(c, this.reach(cx, cz) < 210 ? 1 : 2);
      for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) this.ragged.add(`${cx + i},${cz + j}`);
      this.version++;
      this.changed(c);
    } catch (e) {
      if (epoch === this.epoch && this.pending.get(key) === ctl) {
        const gone = e instanceof ApiError && e.fault.code === 'not_found';
        this.refused.set(key, Date.now() + (gone ? 60_000 : 4_000));
      }
    } finally {
      if (this.pending.get(key) === ctl) this.pending.delete(key);
    }
  }

  /** Once a frame. A square takes some milliseconds to draw, so they come one by one. */
  pump(): void { this.ready.shift()?.(); if (this.ready.length > 6) this.ready.shift()!(); }
  /** A square of endless land. The seed knows how it looks, and the server is only asked where somebody has changed it. */
  private async make(land: Land, cx: number, cz: number): Promise<void> {
    const key = `${cx},${cz}`, ctl = new AbortController(), epoch = this.epoch, held = (): boolean => epoch === this.epoch && this.pending.get(key) === ctl;
    this.pending.set(key, ctl);
    try {
      const [s, t] = await Promise.all([land.square(cx, cz), land.changed.has(key) ? get<TerrainChunk>(`/api/terrain/${cx}/${cz}`, ctl.signal) : null]);
      if (!held()) return;
      await new Promise<void>((go) => this.ready.push(go));
      if (!held()) return;
      const old = this.chunks.get(key); this.stale.delete(key);
      if (old && t && old.rev === t.rev) return;
      const c: Chunk = { key, cx, cz, rev: t?.rev ?? 0, heights: s.heights, cover: s.cover, mesh: null, lod: 0, min: s.min, max: s.max, tone: s.tone, stone: s.stone, up: s.up, level: s.level, old: s.cover };
      if (t) {
        const bytes = decode(t.heights), heights = new Float32Array(bytes.buffer, 0, V * V); let same = true; for (let i = 0; i < V * V && same; i++) same = Math.abs(heights[i] - c.heights[i]) < 0.004;
        c.cover = decode(t.cover); if (!same) { c.heights = heights; delete c.up; c.min = Infinity; c.max = -Infinity; for (const h of heights) { if (h < c.min) c.min = h; if (h > c.max) c.max = h; } for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (this.chunks.get(`${cx + i},${cz + j}`)?.up === undefined) this.ragged.add(`${cx + i},${cz + j}`); }
      }
      if (old) { this.dropped(old); this.bare(old); }
      this.chunks.set(key, c); this.build(c, this.reach(cx, cz) < 210 ? 1 : 2);
      if (s.lid) { const d = new VertexData(), m = new Mesh(`rock ${key}`, this.scene); d.positions = s.lid.pos; d.normals = s.lid.nor; d.colors = s.lid.col; d.indices = s.lid.idx; shape(m, d); pack(m, 'cov', s.lid.cov, 4, 255); m.material = this.mats.terrain; m.hasVertexAlpha = false; m.position.set(cx * CHUNK_SIZE, 0, cz * CHUNK_SIZE); m.receiveShadows = true; m.isPickable = false; m.freezeWorldMatrix(); c.lid = m; this.roofed(m, true); }
      this.version++; this.changed(c); this.grown(c, s.plants, t?.bare ?? []);
    } catch { if (held()) this.refused.set(key, Date.now() + 4_000); } finally { if (this.pending.get(key) === ctl) this.pending.delete(key); }
  }

  private build(c: Chunk, lod: number): void {
    c.mesh?.dispose();
    c.lod = lod;
    const step = lod;
    const cells = N / step;
    const tris = cells * cells * 2 + cells * 8;
    const pos = new Float32Array(tris * 9), nor = new Float32Array(tris * 9), col = new Float32Array(tris * 12), cov = new Float32Array(tris * 12);
    const idx = new Uint16Array(tris * 3);
    const r = rng(c.cx * 73856093 ^ c.cz * 19349663);
    const { tone, up } = this.soften(c, step), rows = this.beyond && this.hues(c, 0) ? Array.from({ length: V }, (_, j) => this.hues(c, j)) : null;
    let v = 0;
    const px = (i: number): number => i * CHUNK_STEP, at = (i: number, j: number): number => c.heights[j * V + i];
    const tri = (i0: number, j0: number, i1: number, j1: number, i2: number, j2: number): void => {
      const y0 = at(i0, j0), y1 = at(i1, j1), y2 = at(i2, j2);
      const ax = px(i1) - px(i0), ay = y1 - y0, az = px(j1) - px(j0);
      const bx = px(i2) - px(i0), by = y2 - y0, bz = px(j2) - px(j0);
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      const ks = [c.cover[j0 * V + i0], c.cover[j1 * V + i1], c.cover[j2 * V + i2]];
      const natural = ks.every((k) => !LAID.has(k) && k !== COVER.floor), bare = natural ? clamp((0.80 - ny) / 0.16, 0, 1) : 0;
      // Cliffs keep hard facets. Gentle ground is one rounded surface with only a breath of them.
      const soft = clamp((ny - 0.80) / 0.14, 0, 1), flat = (1 - soft * 0.90) * (rows ? 0.4 : 1), dab = 1 + (r() - 0.5) * lerp(0.09, 0.018, soft);
      const w = v;
      const put = (i: number, j: number, y: number, k: number): void => {
        // Under a laid floor the ground sinks a hand, so that the two never show through each other.
        pos[v * 3] = px(i); pos[v * 3 + 1] = ks.every((q) => q === COVER.floor) ? y - 0.06 : y; pos[v * 3 + 2] = px(j);
        const o = (j * V + i) * 3;
        const ux = lerp(up[o], nx, flat), uy = lerp(up[o + 1], ny, flat), uz = lerp(up[o + 2], nz, flat), n = Math.hypot(ux, uy, uz) || 1;
        nor[v * 3] = ux / n; nor[v * 3 + 1] = uy / n; nor[v * 3 + 2] = uz / n;
        let q: RGB = [tone[o], tone[o + 1], tone[o + 2]];
        const deep = (c.level?.[j * V + i] ?? 0) - y;
        if (bare > 0) q = mix(q, rows?.[j]?.[COVER.rock] ?? (c.stone ? [c.stone[o], c.stone[o + 1], c.stone[o + 2]] : ROCK), bare);
        if (deep > 0) q = mix(q, rows?.[j]?.[COVER.sea] ?? DEEP, clamp(deep / 5, 0, 0.85));
        col[v * 4] = q[0] * dab; col[v * 4 + 1] = q[1] * dab; col[v * 4 + 2] = q[2] * dab; col[v * 4 + 3] = k === COVER.floor || deep > 0.4 ? 0 : 1;
        cov[v * 4] = k !== COVER.path ? 0 : c.old?.[j * V + i] === COVER.path ? 0.8 : 1;
        cov[v * 4 + 1] = k === COVER.soil ? 1 : 0;
        cov[v * 4 + 2] = k === COVER.sand || k === COVER.sea ? 1 : 0;
        cov[v * 4 + 3] = k === COVER.grass || k === COVER.meadow || k === COVER.forest ? c.tone ? clamp((q[1] - q[2]) * 6, 0, 1) : 1 : 0;
        v++;
      };
      put(i0, j0, y0, ks[0]);
      put(i1, j1, y1, ks[1]);
      put(i2, j2, y2, ks[2]);
      idx[w] = w; idx[w + 1] = w + 2; idx[w + 2] = w + 1;
    };
    for (let j = 0; j < N; j += step) {
      for (let i = 0; i < N; i += step) {
        const a = i + step, b = j + step;
        // Counter-clockwise from above: north-west, south-west, south-east and north-west, south-east, north-east.
        // A steep cell of endless land is split along its contour, or every cliff that runs askew shows teeth.
        const one = Math.abs(at(i, j) - at(a, b)), two = Math.abs(at(a, j) - at(i, b));
        if (c.tone && one > 0.7 && two < one) { tri(i, j, i, b, a, j); tri(a, j, i, b, a, b); continue; }
        tri(i, j, i, b, a, b);
        tri(i, j, a, b, a, j);
      }
    }
    // Skirts hide the seam between two levels of detail.
    const hem = c.tone ? 14 + (c.max - c.min) * 0.5 : 2.5;
    const skirt = (i0: number, j0: number, i1: number, j1: number): void => {
      const o = j0 * V + i0, q = shade(LAID.has(c.cover[o]) ? COVER_COLOR[c.cover[o]] : [tone[o * 3], tone[o * 3 + 1], tone[o * 3 + 2]], 0.9);
      const y0 = at(i0, j0), y1 = at(i1, j1);
      const ring: [number, number, number][] = [[px(i0), y0, px(j0)], [px(i1), y1, px(j1)], [px(i1), y1 - hem, px(j1)], [px(i0), y0, px(j0)], [px(i1), y1 - hem, px(j1)], [px(i0), y0 - hem, px(j0)]];
      const base = v;
      ring.forEach((p, n) => {
        pos.set(p, v * 3);
        nor.set([0, 1, 0], v * 3);
        col.set([q[0], q[1], q[2], 0], v * 4);
        idx[v] = base + [0, 2, 1, 3, 5, 4][n];
        v++;
      });
    };
    for (let i = 0; i < N; i += step) {
      const a = i + step;
      skirt(i, 0, a, 0);
      skirt(a, N, i, N);
      skirt(0, a, 0, i);
      skirt(N, i, N, a);
    }
    const d = new VertexData();
    d.positions = pos;
    d.normals = nor;
    d.colors = col;
    d.indices = idx;
    const m = new Mesh(`ground ${c.key}`, this.scene);
    shape(m, d);
    pack(m, 'cov', cov, 4, 255);
    m.material = rows ? this.mats.beyond : this.mats.terrain;    m.hasVertexAlpha = false;
    m.position.set(c.cx * CHUNK_SIZE, 0, c.cz * CHUNK_SIZE);
    m.receiveShadows = true;
    m.isPickable = false;
    m.freezeWorldMatrix();
    m.doNotSyncBoundingInfo = true;
    c.mesh = m;
  }

  private hues(c: Chunk, j: number): Record<number, RGB> | null { return this.beyond ? huesAt((c.cx + 0.5) * CHUNK_SIZE, c.cz * CHUNK_SIZE + j * CHUNK_STEP) : null; }

  /** Colour and upward direction at every drawn vertex, spread over its neighbours so that no cell shows its outline. */
  private soften(c: Chunk, step: number): { tone: Float32Array; up: Float32Array } {
    if (c.tone && c.up) return { tone: c.tone, up: c.up };
    const tone = c.tone ?? new Float32Array(V * V * 3), up = new Float32Array(V * V * 3), h = c.heights;
    const by = (x: number, z: number): Float32Array | undefined => this.chunks.get(`${c.cx + x},${c.cz + z}`)?.heights;
    // On a border the slope needs the first row of the next chunk, or light would break along a straight line.
    const slope = (o: number, d: number, k: number, back: Float32Array | undefined, on: Float32Array | undefined): number => {
      const a = k > 0 ? h[o - d] : back ? back[o + d * (N - 1)] : 2 * h[o] - h[o + d], b = k < N ? h[o + d] : on ? on[o - d * (N - 1)] : 2 * h[o] - h[o - d];
      return (b - a) / 2;
    };
    const west = by(-1, 0), east = by(1, 0), north = by(0, -1), south = by(0, 1);
    for (let j = 0; j < V; j += step) for (let i = 0, hues = this.hues(c, j) ?? COVER_COLOR; i < V; i += step) {
      // The reach shrinks towards an edge, where only the row shared with the next chunk counts. So both sides agree without asking each other.
      const ri = Math.min(REACH, i, N - i), rj = Math.min(REACH, j, N - j), o = j * V + i;
      let r = 0, g = 0, b = 0, sum = 0;
      if (!c.tone) for (let dj = -rj; dj <= rj; dj++) for (let di = -ri; di <= ri; di++) {
        const k = c.cover[o + dj * V + di];
        if (LAID.has(k)) continue;
        const q = hues[k] ?? ROCK, w = (1 - Math.abs(di) / (ri + 1)) * (1 - Math.abs(dj) / (rj + 1));
        r += q[0] * w; g += q[1] * w; b += q[2] * w; sum += w;
      }
      const q = sum > 0 ? [r / sum, g / sum, b / sum] : hues[COVER.grass];
      if (!c.tone) { tone[o * 3] = q[0]; tone[o * 3 + 1] = q[1]; tone[o * 3 + 2] = q[2]; }
      const sx = slope(o, 1, i, west, east) / CHUNK_STEP, sz = slope(o, V, j, north, south) / CHUNK_STEP, l = Math.hypot(sx, 1, sz);
      up[o * 3] = -sx / l; up[o * 3 + 1] = 1 / l; up[o * 3 + 2] = -sz / l;
    }
    return { tone, up };
  }

  private cell(x: number, z: number): { c: Chunk; i: number; j: number; u: number; w: number } | null {
    const cx = Math.floor(x / CHUNK_SIZE), cz = Math.floor(z / CHUNK_SIZE);
    const c = this.chunks.get(`${cx},${cz}`);
    if (!c) return null;
    const fx = (x - cx * CHUNK_SIZE) / CHUNK_STEP, fz = (z - cz * CHUNK_SIZE) / CHUNK_STEP;
    const i = Math.min(N - 1, Math.floor(fx)), j = Math.min(N - 1, Math.floor(fz));
    return { c, i, j, u: fx - i, w: fz - j };
  }

  /** Height of the drawn surface, or null where nothing is loaded. */
  height(x: number, z: number): number | null {
    if (this.under?.has(x, z)) return deepGround(x, z);
    const q = this.cell(x, z);
    if (!q) return null;
    const h = q.c.heights, o = q.j * V + q.i;
    const nw = h[o], ne = h[o + 1], sw = h[o + V], se = h[o + V + 1];
    return q.w > q.u ? nw + (sw - nw) * q.w + (se - sw) * q.u : nw + (ne - nw) * q.u + (se - ne) * q.w;
  }
  /** Height of the still water over or beside a point, 0 for the sea. */
  level(x: number, z: number): number { const q = this.cell(x, z); return q?.c.level ? q.c.level[(q.j + (q.w > 0.5 ? 1 : 0)) * V + q.i + (q.u > 0.5 ? 1 : 0)] : 0; }
  coverAt(x: number, z: number): number {
    const q = this.cell(x, z);
    if (!q) return COVER.sea;
    return q.c.cover[(q.j + (q.w > 0.5 ? 1 : 0)) * V + q.i + (q.u > 0.5 ? 1 : 0)];
  }

  /** First ground hit along a ray, by marching and bisecting. */
  cast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, far: number): [number, number, number] | null {
    let prev = 0;
    let step = 0.5;
    for (let t = 0.2; t < far; t += step) {
      const h = this.height(ox + dx * t, oz + dz * t);
      const y = oy + dy * t;
      if (h !== null && y < Math.max(h, -0.05)) {
        let a = prev, b = t;
        for (let i = 0; i < 12; i++) {
          const m = (a + b) / 2;
          const g = this.height(ox + dx * m, oz + dz * m) ?? -Infinity;
          if (oy + dy * m < Math.max(g, -0.05)) b = m; else a = m;
        }
        return [ox + dx * b, oy + dy * b, oz + dz * b];
      }
      prev = t;
      step = h === null ? 2 : clamp((y - h) * 0.4, 0.3, 6);
    }
    return null;
  }
}
