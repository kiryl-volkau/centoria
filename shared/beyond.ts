// The land of the dead: one long island far outside the map. In the north the bright country rises above a sea of cloud,
// in the south the sunken country lies behind a black ridge, and a grey shore joins them. Pure, so that server and page agree on every metre.
import type { Vec3 } from './units.ts';

export type Realm = 'high' | 'shore' | 'low';
/** One thing the record says of a life, and what it weighs: above nothing for good, below for harm. */
export interface Reason { kind: 'killed' | 'struck' | 'shot' | 'took' | 'slighted' | 'denied' | 'broke' | 'pressed' | 'threatened' | 'resented' | 'cared' | 'fed' | 'buried' | 'taught' | 'gave' | 'kept' | 'forgave' | 'spared' | 'built' | 'wrote' | 'served' | 'guarded' | 'worked' | 'raised' | 'loved' | 'child' | 'forgiven' | 'years'; v: number; n?: number; who?: string; t?: number }
/** Middle of the shore. Far enough that nothing on the islands can be seen or reached from here. */
export const MID = { x: 0, z: 8000 } as const;
const HALF = { x: 420, z: 760 } as const;
export const beyond = (x: number, z: number): boolean => Math.abs(x - MID.x) < HALF.x && Math.abs(z - MID.z) < HALF.z;

const HIGH = { v: -335, r: 215 } as const, LOW = { v: 335, r: 165 } as const;
export const CROWN: readonly [number, number] = [MID.x, MID.z + HIGH.v], PIT: readonly [number, number] = [MID.x, MID.z + LOW.v];

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const draw = (i: number, j: number, s: number): number => { let h = (Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(s, 2147483629)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x: number, z: number, s: number): number => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g); return lerp(lerp(draw(i, j, s), draw(i + 1, j, s), u), lerp(draw(i, j + 1, s), draw(i + 1, j + 1, s), u), w); };
const layers = (x: number, z: number, s: number): number => noise(x, z, s) * 0.56 + noise(x * 2.1, z * 2.1, s + 1) * 0.29 + noise(x * 4.3, z * 4.3, s + 2) * 0.15;

/** Ways that everybody can walk, as points with the height of the ground there. */
const UP: readonly Vec3[] = [[0, 1.5, 0], [5, 1.9, -42], [15, 4.4, -80], [-6, 9, -122], [-40, 14, -156], [-32, 19.2, -198], [14, 24.4, -220], [54, 30, -252], [50, 37, -296], [30, 43, -318]];
const DOWN: readonly Vec3[] = [[0, 1.5, 0], [-6, 1.9, 42], [-4, 5.5, 84], [3, 12, 124], [0, 17, 160], [-32, 14.4, 188], [-70, 11, 218], [-96, 8, 268], [-86, 5.2, 316], [-58, 2.6, 336]];
export const WAYS: readonly (readonly Vec3[])[] = [UP, DOWN].map((l) => l.map(([u, y, v]) => [MID.x + u, y, MID.z + v] as Vec3));

/** Distance to the nearest way and the height it has there. */
function way(u: number, v: number): { d: number; y: number } {
  let d = 1e9, y = 0;
  for (const line of v < 0 ? [UP] : [DOWN]) for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!, b = line[i]!, du = b[0] - a[0], dv = b[2] - a[2], t = clamp(((u - a[0]) * du + (v - a[2]) * dv) / (du * du + dv * dv), 0, 1), q = Math.hypot(a[0] + du * t - u, a[2] + dv * t - v);
    if (q < d) { d = q; y = lerp(a[1], b[1], t); }
  }
  return { d, y };
}

/** Still waters of the bright country: place and radius. The first lies on the crown. */
const POOLS: readonly (readonly [u: number, v: number, r: number])[] = [[0, HIGH.v, 27], [-74, -236, 17], [66, -204, 12], [96, -330, 19], [-92, -352, 22], [-44, -446, 17], [40, -430, 14], [-18, -168, 9]];

function bright(u: number, v: number): number {
  const du = u, dv = v - HIGH.v, d = Math.hypot(du, dv), a = Math.atan2(du, -dv), rim = HIGH.r * (0.84 + 0.22 * noise(9 + Math.cos(a) * 2.2, 9 + Math.sin(a) * 2.2, 11) + 0.08 * noise(30 + Math.cos(a) * 7, 30 + Math.sin(a) * 7, 12)), e = rim - d;
  if (e < -12) return -14;
  const t = clamp(e / rim, 0, 1), raw = 5 + 43 * t ** 1.12 + (layers(u / 54, v / 54, 13) - 0.5) * 9 * smooth(0, 0.2, t), step = 5.4, q = raw / step, base = Math.floor(q);
  let y = lerp(raw, (base + smooth(0.66, 0.98, q - base)) * step, 0.86) + (noise(u / 9, v / 9, 14) - 0.5) * 0.5;
  y = lerp(45, y, smooth(31, 46, d));
  return lerp(-14, y, smooth(-9, 6, e));
}
function sunken(u: number, v: number): number {
  const du = u, dv = v - LOW.v, d = Math.hypot(du, dv), a = Math.atan2(du, dv), wob = noise(5 + Math.cos(a) * 1.9, 5 + Math.sin(a) * 1.9, 21), ridge = LOW.r + 26 * (wob - 0.5), teeth = Math.abs(noise(40 + Math.cos(a) * 9, 40 + Math.sin(a) * 9, 22) - 0.5) * 2, crest = 27 + 15 * wob + 13 * (1 - teeth) * noise(60 + Math.cos(a) * 21, 60 + Math.sin(a) * 21, 23);
  if (d > ridge) return lerp(crest, -10, smooth(0, 1, (d - ridge) / 74) ** 0.8) + (layers(u / 17, v / 17, 24) - 0.5) * 7 * smooth(70, 20, d - ridge);
  if (d < 12) return 1.5 - smooth(7, 12, d) * 4;
  const shore = 41 + 9 * noise(80 + Math.cos(a) * 3, 80 + Math.sin(a) * 3, 25);
  if (d < shore) return lerp(-3.2, 0.7, smooth(shore - 13, shore, d));
  const k = (d - shore) / (ridge - shore), raw = 0.7 + (crest - 0.7) * k ** 1.7 + (layers(u / 30, v / 30, 26) - 0.5) * 7 * smooth(0, 0.25, k) * smooth(1, 0.8, k), step = 4.6, q = raw / step, base = Math.floor(q);
  return lerp(raw, (base + smooth(0.6, 0.94, q - base)) * step + 0.7, 0.78 * smooth(1, 0.86, k)) + (noise(u / 5, v / 5, 27) - 0.5) * 0.7;
}
function strand(u: number, v: number): number {
  const wide = 50 + 26 * (noise(v / 38, 3, 31) - 0.5), y = 2 - (Math.abs(u + 14 * (noise(v / 46, 8, 32) - 0.5)) / wide) ** 2 * 2.7 + (layers(u / 24, v / 24, 33) - 0.5) * 1.5;
  return lerp(y, -9, smooth(96, 150, Math.abs(v)));
}
/** The ground without the hollows of the still waters. */
function bed(u: number, v: number): number {
  let y = -9.5 + 2 * noise(u / 60, v / 60, 41);
  if (Math.abs(v) < 150) y = Math.max(y, strand(u, v)); if (v < -60) y = Math.max(y, bright(u, v)); if (v > 60) y = Math.max(y, sunken(u, v));
  const w = way(u, v); return w.d < 13 ? lerp(w.y, y, smooth(2.4, 13, w.d)) : y;
}
export interface Pool { x: number; z: number; r: number; y: number }
export const pools: readonly Pool[] = POOLS.map(([u, v, r]) => ({ x: MID.x + u, z: MID.z + v, r, y: bed(u, v) - 0.1 }));

/** Height of the ground. Only for points of which beyond() says yes. */
export function ground(x: number, z: number): number {
  const u = x - MID.x, v = z - MID.z; let y = bed(u, v);
  if (v < -60) for (const p of pools) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r + 5) { y = lerp(p.y + 0.12, y, smooth(p.r, p.r + 5, d)); if (d < p.r) y -= 0.62 * smooth(p.r, p.r - 3, d); if (d < 6.5 && p === pools[0]) y = lerp(p.y + 0.9, y, smooth(4, 6.5, d)); } }
  return y;
}
export const onWay = (x: number, z: number): boolean => way(x - MID.x, z - MID.z).d < 2.1 + 0.8 * noise(x / 3, z / 3, 51);
/** Where a point belongs. Between the two countries lies the shore. */
export const realmAt = (z: number): Realm => (z - MID.z < -104 ? 'high' : z - MID.z > 142 ? 'low' : 'shore');
/** How much of the bright and of the sunken country there is in light, sky and sound, each 0 to 1. */
export const tone = (z: number): { high: number; low: number } => ({ high: smooth(-34, -128, z - MID.z), low: smooth(40, 172, z - MID.z) });

/** Whatever stands there for good. r is how much room it takes from whoever walks. */
export interface Prop { kind: 'tree' | 'elder' | 'arch' | 'snag' | 'stone' | 'spire' | 'lamp' | 'boat'; x: number; y: number; z: number; yaw: number; size: number; r: number; seed: number }
let stood: Prop[] | undefined;
export function props(): readonly Prop[] {
  if (stood) return stood; const out: Prop[] = [];
  const free = (x: number, z: number, room: number): boolean => way(x - MID.x, z - MID.z).d > room + 2.6 && pools.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + room) && out.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + room);
  const flat = (x: number, z: number): number => Math.hypot(ground(x + 1.2, z) - ground(x - 1.2, z), ground(x, z + 1.2) - ground(x, z - 1.2)) / 2.4;
  const put = (kind: Prop['kind'], x: number, z: number, size: number, r: number, k: number, yaw = draw(k, 7, 63) * 6.283): void => { out.push({ kind, x, y: ground(x, z), z, yaw, size, r, seed: Math.floor(draw(k, 9, 64) * 1e6) }); };
  put('elder', CROWN[0], CROWN[1], 1, 2.6, 1, 0);
  // Arches over the way up, square to it.
  for (const i of [2, 4, 6, 8]) { const a = WAYS[0]![i]!, b = WAYS[0]![i + 1]!; put('arch', a[0], a[2], 1, 0, 100 + i, Math.atan2(b[0] - a[0], b[2] - a[2])); }
  WAYS.forEach((line, side) => { let left = 9; for (let i = 1; i < line.length; i++) { const a = line[i - 1]!, b = line[i]!, l = Math.hypot(b[0] - a[0], b[2] - a[2]); for (; left < l; left += side ? 23 : 17) { const t = left / l, n = out.length, s = n % 2 ? 1 : -1; if (Math.abs(lerp(a[2], b[2], t) - MID.z) < 128) put('lamp', lerp(a[0], b[0], t) + (s * 2.9 * (b[2] - a[2])) / l, lerp(a[2], b[2], t) - (s * 2.9 * (b[0] - a[0])) / l, 1, 0.2, 200 + n); } left -= l; } });
  for (let k = 0, n = 0; k < 1500 && n < 230; k++) { const a = draw(k, 1, 65) * 6.283, d = 40 + 172 * draw(k, 2, 65) ** 0.8, x = CROWN[0] + Math.sin(a) * d, z = CROWN[1] + Math.cos(a) * d, y = ground(x, z); if (y < 4 || layers(x / 40, z / 40, 66) < 0.47 || flat(x, z) > 0.5 || !free(x, z, 2.4)) continue; put('tree', x, z, 0.75 + 0.7 * draw(k, 3, 65), 0.35, 1000 + k); n++; }
  for (let k = 0, n = 0; k < 900 && n < 34; k++) { const a = draw(k, 1, 67) * 6.283, d = 52 + 108 * draw(k, 2, 67), x = PIT[0] + Math.sin(a) * d, z = PIT[1] + Math.cos(a) * d; if (!free(x, z, 5) || ground(x, z) < 0.4) continue; put('spire', x, z, 0.6 + 1.3 * draw(k, 3, 67) ** 2, 1.5, 3000 + k); n++; }
  for (let k = 0, n = 0; k < 1500 && n < 110; k++) { const a = draw(k, 1, 68) * 6.283, d = 49 + 98 * draw(k, 2, 68), x = PIT[0] + Math.sin(a) * d, z = PIT[1] + Math.cos(a) * d; if (!free(x, z, 1.4) || ground(x, z) < 0.5 || flat(x, z) > 0.45) continue; put('stone', x, z, 0.8 + 0.7 * draw(k, 3, 68), 0.5, 5000 + k, Math.atan2(PIT[0] - x, PIT[1] - z)); n++; }
  for (let k = 0, n = 0; k < 900 && n < 70; k++) { const a = draw(k, 1, 69) * 6.283, d = 50 + 160 * draw(k, 2, 69), x = PIT[0] + Math.sin(a) * d, z = PIT[1] + Math.cos(a) * d; if (!free(x, z, 1.6) || ground(x, z) < 0.6 || flat(x, z) > 0.8) continue; put('snag', x, z, 0.7 + 0.8 * draw(k, 3, 69), 0.3, 7000 + k); n++; }
  for (const [k, u, v] of [[1, 31, -14], [2, 38, 22], [3, -37, -30], [4, -34, 34], [5, 29, 58]] as const) put('boat', MID.x + u, MID.z + v, 1, 1.2, 9000 + k);
  return (stood = out);
}
/** True where something stands in the way of a body. */
let taken: Set<number> | undefined;
const spot = (x: number, z: number): number => Math.floor(x * 2 + 4000) * 40_000 + Math.floor((z - 7000) * 2);
export function blocked(x: number, z: number): boolean {
  if (!taken) {
    taken = new Set(); const mark = (x0: number, z0: number, r: number): void => { for (let a = -r; a <= r + 0.01; a += 0.25) for (let b = -r; b <= r + 0.01; b += 0.25) if (Math.hypot(a, b) <= r) taken!.add(spot(x0 + a, z0 + b)); };
    for (const p of props()) if (p.kind === 'arch') for (const s of [-3.4, 3.4]) mark(p.x + s * Math.cos(p.yaw), p.z - s * Math.sin(p.yaw), 0.6); else if (p.r > 0.15) mark(p.x, p.z, p.r);
  }
  return taken.has(spot(x, z));
}
