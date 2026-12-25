// Makes ground, waters and wild plants of the endless land beside the page, so that no picture has to wait for them.
import { CHUNK_SIZE, CHUNK_STEP, CHUNK_VERTS } from '../../../shared/units.ts';
import { COVER } from '../../../shared/scene.ts';
import { wide, type Biome, type Growth, type Wide } from '../../../shared/wide.ts';
import { canopyAt, hueAt } from './climes.ts';
import { chart } from './chart.ts';

export interface Square { heights: Float32Array; cover: Uint8Array; tone: Float32Array; stone: Float32Array; up: Float32Array; /** Surface of the water at each point, or nothing where only the sea can be. */ level: Float32Array | null; plants: Growth[]; /** Rock over hollow ground: the hill on top and the vault below. */ lid: Lid | null; min: number; max: number }
export interface Lid { pos: Float32Array; nor: Float32Array; col: Float32Array; cov: Float32Array; idx: Uint32Array }
export interface FarTile { pos: Float32Array; nor: Float32Array; col: Float32Array; cov: Float32Array; min: number; max: number }
export type Ask = { n: number; seed: string; square: [cx: number, cz: number] } | { n: number; seed: string; far: [x: number, z: number, cell: number, cells: number] } | { n: number; seed: string; chart: [x: number, z: number, size: number, points: number] };
export type Answer = { n: number; square: Square } | { n: number; far: FarTile } | { n: number; chart: Uint8ClampedArray<ArrayBuffer>; rivers: ReturnType<Wide['rivers']> };

const LAIN: Record<Biome, number> = { sea: COVER.sea, shore: COVER.sand, meadow: COVER.meadow, heath: COVER.grass, wood: COVER.forest, pines: COVER.forest, snow: COVER.grass, marsh: COVER.grass, desert: COVER.sand, broken: COVER.clay, mountain: COVER.rock, ash: COVER.rock, glow: COVER.meadow };
const V = CHUNK_VERTS;

function square(w: Wide, cx: number, cz: number): Square {
  const heights = new Float32Array(V * V), cover = new Uint8Array(V * V), tone = new Float32Array(V * V * 3), stone = new Float32Array(V * V * 3), up = new Float32Array(V * V * 3), level = new Float32Array(V * V); let min = Infinity, max = -Infinity, wet = false;
  const G = V + 2, g = new Float32Array(G * G); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = cx * CHUNK_SIZE + (i - 1) * CHUNK_STEP, z = cz * CHUNK_SIZE + (j - 1) * CHUNK_STEP, y = w.height(x, z); g[j * G + i] = y; if (i && j && i <= V && j <= V) { const l = w.water(x, z), o = (j - 1) * V + i - 1; level[o] = l; if (l > 0) wet = true; } }
  for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
    const o = j * V + i, q = (j + 1) * G + i + 1, x = cx * CHUNK_SIZE + i * CHUNK_STEP, z = cz * CHUNK_SIZE + j * CHUNK_STEP, y = g[q], l = level[o]; heights[o] = y; if (y < min) min = y; if (y > max) max = y;
    const sx = (g[q + 1] - g[q - 1]) / (2 * CHUNK_STEP), sz = (g[q + G] - g[q - G]) / (2 * CHUNK_STEP), n = Math.hypot(sx, 1, sz); up[o * 3] = -sx / n; up[o * 3 + 1] = 1 / n; up[o * 3 + 2] = -sz / n;
    const h = hueAt(w, x, z, y, l), under = w.roof(x, z) !== undefined; tone.set(under ? h.stone.map((v) => v * 0.8) : h.ground, o * 3); stone.set(h.stone, o * 3);
    cover[o] = y < l - 0.05 ? COVER.sea : w.road(x, z) ? COVER.path : under || Math.hypot(sx, sz) > 0.8 ? COVER.rock : LAIN[w.biome(x, z)];
  }
  return { heights, cover, tone, stone, up, level: wet ? level : null, plants: [...w.plants(cx, cz)], lid: lid(w, cx, cz), min, max };
}
/** Halls and passages are cut into the ground, so what lies over them is laid back on top: the hill as it was, and the vault that one sees from below. */
function lid(w: Wide, cx: number, cz: number): Lid | null {
  const x0 = cx * CHUNK_SIZE, z0 = cz * CHUNK_SIZE, n = CHUNK_SIZE, over = (i: number, j: number): boolean => w.roof(x0 + i + 0.5, z0 + j + 0.5) !== undefined, H = 6; if (!w.rooms(x0 + n / 2, z0 + n / 2).some((r) => !r.open)) return null;
  const M = n + 2 * H, on = new Uint8Array(M * M); let any = false; for (let j = -H; j < n + H; j++) for (let i = -H; i < n + H; i++) if (over(i, j)) { on[(j + H) * M + i + H] = 1; any = true; } if (!any) return null;
  // Whether one could walk in under the roof from here: the ground is cut away as deep as the floor inside. Where it is cut less, that is the wall of a hall, and the hill goes over it.
  const open = (x: number, z: number, i: number, j: number): boolean => { const y = w.height(x, z); if (y > w.outside(x, z) - 0.3) return false; let near = Infinity, floor = y; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const p = i + a + H, q = j + b + H, d = a * a + b * b; if (d < near && p >= 0 && q >= 0 && p < M && q < M && on[q * M + p]) { near = d; floor = w.height(x0 + i + a + 0.5, z0 + j + b + 0.5); } } return y < floor + 0.9; };
  // One metre more on every side, so that roof and wall meet inside the rock, and three where the hill is whole: the ground is drawn in steps of two metres and falls short of the wall by up to a step and its diagonal.
  const by = (i: number, j: number, r: number): boolean => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const p = i + a + H, q = j + b + H; if (p >= 0 && q >= 0 && p < M && q < M && on[q * M + p]) return true; } return false; };
  const raw = new Uint8Array(M * M), lies = new Uint8Array(M * M); for (let j = -3; j <= n + 2; j++) for (let i = -3; i <= n + 2; i++) if (by(i, j, 1) || by(i, j, 3) && !open(x0 + i + 0.5, z0 + j + 0.5, i, j)) raw[(j + H) * M + i + H] = 1;
  // A piece that hangs on by one side only is left away.
  for (let j = -2; j <= n + 1; j++) for (let i = -2; i <= n + 1; i++) { const o = (j + H) * M + i + H; if (raw[o] && (on[o] || raw[o - 1] + raw[o + 1] + raw[o - M] + raw[o + M] > 1)) lies[o] = 1; }
  const has = (i: number, j: number): boolean => lies[(j + H) * M + i + H] === 1;
  // The rim goes straight through the steps of the squares. It is worked out from the squares around alone, so both sides of a seam agree.
  const rim = (i: number, j: number): [number, number] => {
    const x = x0 + i, z = z0 + j; if (has(i, j) && has(i - 1, j) && has(i, j - 1) && has(i - 1, j - 1)) return [x, z]; let sum = 0, u = 0, v = 0; for (let b = -2; b < 2; b++) for (let a = -2; a < 2; a++) if (has(i + a, j + b)) { sum++; u += a + 0.5; v += b + 0.5; }
    const l = Math.hypot(u, v); if (l < 0.5) return [x, z]; const go = Math.max(-0.75, Math.min(0.75, (8 - sum) / 4)); return [x - u / l * go, z - v / l * go];
  };
  const pos: number[] = [], nor: number[] = [], col: number[] = [], cov: number[] = [], idx: number[] = [];
  const top = (x: number, z: number): number => w.outside(x, z) + 0.04, under = (x: number, z: number): number => { for (const [a, b] of [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const r = w.roof(x + a, z + b); if (r !== undefined) return Math.min(r, top(x, z)); } return top(x, z); };
  const put = (x: number, y: number, z: number, u: number, v: number, t: number, c: readonly number[], out: number): number => { pos.push(x - x0, y, z - z0); nor.push(u, v, t); col.push(c[0], c[1], c[2], out); cov.push(0, 0, 0, 0); return pos.length / 3 - 1; };
  const face = (p: [number, number, number][], u: number, v: number, t: number, c: readonly number[][], out: number): void => { const k = p.map((q, i) => put(q[0], q[1], q[2], u, v, t, c[i], out)); idx.push(k[0], k[2], k[1], k[0], k[3], k[2]); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (!has(i, j)) continue; const x = x0 + i, z = z0 + j, at = [rim(i, j), rim(i, j + 1), rim(i + 1, j + 1), rim(i + 1, j)], up = at.map(([a, b]) => top(a, b)), low = at.map(([a, b]) => under(a, b)), gx = (up[3] + up[2] - up[0] - up[1]) / 2, gz = (up[1] + up[2] - up[0] - up[3]) / 2, l = Math.hypot(gx, 1, gz), steep = Math.hypot(gx, gz), bare = Math.min(1, Math.max(0, (steep - 0.62) / 0.4));
    const paint = at.map(([a, b], k) => { const h = hueAt(w, a, b, up[k], 0); return h.ground.map((v, q) => v + (h.stone[q] - v) * bare); }), rock = at.map(([a, b], k) => hueAt(w, a, b, up[k], 0).stone.map((v) => v * 0.78));
    face(at.map(([a, b], k) => [a, up[k], b]), -gx / l, 1 / l, -gz / l, paint, 1); face([0, 3, 2, 1].map((k) => [at[k][0], low[k], at[k][1]]), 0, -1, 0, [0, 3, 2, 1].map((k) => rock[k]), 0);
    // The brow over a way in.
    for (const [a, b, p, q, u, t] of [[0, -1, 3, 0, 0, -1], [1, 0, 2, 3, 1, 0], [0, 1, 1, 2, 0, 1], [-1, 0, 0, 1, -1, 0]]) if (!has(i + a, j + b) && open(x + 0.5 + a * 1.1, z + 0.5 + b * 1.1, i + a, j + b)) face([[at[p][0], up[p], at[p][1]], [at[p][0], low[p], at[p][1]], [at[q][0], low[q], at[q][1]], [at[q][0], up[q], at[q][1]]], u, 0, t, [rock[p], rock[p], rock[q], rock[q]], 0);
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Float32Array(col), cov: new Float32Array(cov), idx: new Uint32Array(idx) };
}
/** Far land has the crowns of its woods for a surface, and its lakes painted on. */
function far(w: Wide, x0: number, z0: number, cell: number, cells: number): FarTile {
  const n = cells + 1, G = n + 2, y = new Float32Array(G * G), pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), col = new Float32Array(n * n * 4), cov = new Float32Array(n * n * 4); let min = Infinity, max = -Infinity;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) y[j * G + i] = w.height(x0 + (i - 1) * cell, z0 + (j - 1) * cell);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const o = j * n + i, q = (j + 1) * G + i + 1, x = x0 + i * cell, z = z0 + j * cell, sx = (y[q + 1] - y[q - 1]) / (2 * cell), sz = (y[q + G] - y[q - G]) / (2 * cell), k = Math.hypot(sx, 1, sz), l = w.water(x, z), h = y[q], c = canopyAt(w, x, z, h, l, w.slope(x, z)), lake = l > 0 && h < l, top = lake ? l : h + c.rise;
    pos[o * 3] = i * cell; pos[o * 3 + 1] = top; pos[o * 3 + 2] = j * cell; nor[o * 3] = -sx / k; nor[o * 3 + 1] = 1 / k; nor[o * 3 + 2] = -sz / k; const t = lake ? [0.17, 0.36, 0.38] : c.tone; col[o * 4] = t[0]; col[o * 4 + 1] = t[1]; col[o * 4 + 2] = t[2]; col[o * 4 + 3] = lake || h < 0.5 ? 0 : 1; cov[o * 4 + 3] = lake ? 0 : Math.min(1, Math.max(0, (t[1] - t[2]) * 6)); if (top < min) min = top; if (top > max) max = top;
  }
  return { pos, nor, col, cov, min, max };
}
const post = (globalThis as unknown as { postMessage(m: Answer, t: Transferable[]): void }).postMessage.bind(globalThis);
globalThis.onmessage = (e: MessageEvent<Ask>): void => {
  const m = e.data, w = wide(m.seed);
  if ('square' in m) { const s = square(w, m.square[0], m.square[1]); post({ n: m.n, square: s }, [s.heights.buffer, s.cover.buffer, s.tone.buffer, s.stone.buffer, s.up.buffer, ...(s.level ? [s.level.buffer] : [])] as ArrayBuffer[]); }
  else if ('chart' in m) { const [x, z, size, points] = m.chart, px = chart(w, x, z, size, points); post({ n: m.n, chart: px, rivers: w.rivers(x, z, size) }, [px.buffer]); }
  else { const f = far(w, ...m.far); post({ n: m.n, far: f }, [f.pos.buffer, f.nor.buffer, f.col.buffer, f.cov.buffer] as ArrayBuffer[]); }
};
