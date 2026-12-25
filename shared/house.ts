// Pure geometry of a building somebody thought up: rooms that touch, openings, stairs, roofs. The engine walks in it and the page draws it from the same reckoning.
// A plan is laid out in metres, x along the front and z towards the back, with every measure on a grid of a quarter of a metre. Side 0 is -z, 1 is +x, 2 is +z, 3 is -x.
// What stands is reckoned about the middle of all its rooms, which is the pos of the structure.
import type { StructureView } from './scene.ts';
import type { Rect, Surface } from './works.ts';

/** What a wall is made of. Posts leave the sides open, a fence stands round a yard. */
export type RoomWall = 'timber' | 'stone' | 'clay' | 'wattle' | 'posts' | 'fence';
export type RoofShape = 'gable' | 'hip' | 'shed' | 'flat' | 'cone' | 'dome' | 'none';
export type RoofCover = 'thatch' | 'shingle' | 'slate' | 'tile' | 'turf';
export interface HouseRoom {
  /** What it is meant for, in the words of whoever drew it. */ use: string;
  /** Middle and size. A round room is as deep as it is wide. */ x: number; z: number; w: number; d: number; round?: 1;
  /** Storey its floor lies on, 0 for the ground, and how many storeys it has. */ low?: number; up: number;
  wall: RoomWall; roof: RoofShape; cover: RoofCover; /** The way the ridge runs, or the side a shed roof falls to. */ along?: 'x' | 'z'; /** Rise of the roof for every metre across. */ pitch?: number;
  /** Pillars inside that carry floor and roof. */ pillars?: number;
  /** The beams are braced against each other as trusses and reach further without a pillar. */ truss?: 1;
  /** Sheets of metal over the slate, left from an older house. Nobody lays them by a plan. */ clad?: 'copper';
}
export interface HouseGap { kind: 'door' | 'window' | 'arch'; x: number; z: number; wide: number; /** Storey it lies on. */ at?: number }
/** A straight flight in a room, from one storey to the next. It climbs along the axis, towards the high end when dir is 1. */
export interface HouseStair { room: number; from: number; x0: number; z0: number; x1: number; z1: number; axis: 'x' | 'z'; dir: 1 | -1; ladder?: 1 }
/** A balcony, or a bridge from one part to another. */
export interface HouseLedge { x0: number; z0: number; x1: number; z1: number; at: number; bridge?: 1 }
export interface HouseFire { room: number; x: number; z: number; side: 0 | 1 | 2 | 3 }
export interface House { name: string; /** Height of one storey. */ tall: number; rooms: HouseRoom[]; gaps: HouseGap[]; stairs: HouseStair[]; ledges?: HouseLedge[]; fires?: HouseFire[] }

export const GRID = 0.25;
export const snap = (v: number): number => Math.round(v / GRID) * GRID;
export const HOUSE_MOST = { rooms: 14, least: 2, side: 16, across: 40, storeys: 5, area: 700, gaps: 60, stairs: 12, ledges: 8, fires: 6 };
/** Half of the space a wall takes from the floors beside it. */
const IN = 0.2;
const FENCE = 1;
export const topOf = (r: HouseRoom): number => (r.low ?? 0) + r.up;
export const lies = (r: HouseRoom, k: number): boolean => k >= (r.low ?? 0) && k < topOf(r);
export const roomRect = (r: HouseRoom, rim = 0): Rect => ({ x0: r.x - r.w / 2 - rim, x1: r.x + r.w / 2 + rim, z0: r.z - r.d / 2 - rim, z1: r.z + r.d / 2 + rim });
/** The outline of a room as corners, in the order of the sides. A round one is reckoned with eight sides, each as far from the middle as its size says. */
export function outline(r: HouseRoom, rim = 0): [number, number][] {
  if (!r.round) { const { x0, x1, z0, z1 } = roomRect(r, rim); return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; }
  const R = (r.w / 2 + rim) / Math.cos(Math.PI / 8); return [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = -Math.PI / 8 * 5 + (i * Math.PI) / 4; return [r.x + Math.cos(a) * R, r.z + Math.sin(a) * R]; });
}
export function within(r: HouseRoom, x: number, z: number, rim = 0): boolean {
  const a = Math.abs(x - r.x), b = Math.abs(z - r.z); if (!r.round) return a < r.w / 2 + rim && b < r.d / 2 + rim; const q = r.w / 2 + rim; return a < q && b < q && (a + b) * Math.SQRT1_2 < q;
}
/** The room over a point of the plan, the round ones first because they cut into the others. Yards count only when nothing else is there. */
export function roomAt(h: House, x: number, z: number, storey = 0): number {
  let best = -1, rank = 0; for (const [i, r] of h.rooms.entries()) { if (!lies(r, storey) || !within(r, x, z)) continue; const n = r.wall === 'fence' ? 1 : r.round ? 3 : 2; if (n > rank) { rank = n; best = i; } } return best;
}
export function boundsOf(h: House): Rect {
  const all: Rect[] = [...h.rooms.map((r) => roomRect(r)), ...(h.ledges ?? [])];
  return { x0: Math.min(...all.map((q) => q.x0)), x1: Math.max(...all.map((q) => q.x1)), z0: Math.min(...all.map((q) => q.z0)), z1: Math.max(...all.map((q) => q.z1)) };
}
export const middleOf = (h: House): [number, number] => { const b = boundsOf(h); return [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2]; };

// ---------------------------------------------------------------- walls
export interface HouseHole { a: number; b: number; y0: number; y1: number; kind: HouseGap['kind']; /** Which gap of the plan. */ gap: number }
/** One stretch of wall on one storey. The room lies to one side, other is the room beyond it or -1 for the open air. */
export interface HouseWall { ax: number; az: number; bx: number; bz: number; len: number; y0: number; y1: number; mat: RoomWall; room: number; other: number; storey: number; /** Direction out of the room. */ nx: number; nz: number; /** Middle and radius of the round room it belongs to. */ arc?: [number, number, number]; holes: HouseHole[] }
const STRENGTH: Record<RoomWall, number> = { fence: 0, posts: 1, wattle: 2, clay: 3, timber: 4, stone: 5 };
/** The part of a line from a to b that lies inside a convex outline, as two shares of its length. */
function cut(ax: number, az: number, bx: number, bz: number, poly: [number, number][]): [number, number] | undefined {
  let lo = 0, hi = 1; for (let i = 0; i < poly.length; i++) {
    const [px, pz] = poly[i]!, [qx, qz] = poly[(i + 1) % poly.length]!, nx = qz - pz, nz = px - qx, da = (ax - px) * nx + (az - pz) * nz, db = (bx - px) * nx + (bz - pz) * nz;
    if (da > 0 && db > 0) return undefined; if (da > 0) lo = Math.max(lo, da / (da - db)); else if (db > 0) hi = Math.min(hi, da / (da - db));
  } return hi - lo > 1e-6 ? [lo, hi] : undefined;
}
type Edge = Pick<HouseWall, 'ax' | 'az' | 'bx' | 'bz' | 'mat' | 'room' | 'other' | 'nx' | 'nz' | 'arc'>;
/** What of a line stays when everything inside some outlines is taken away. */
function without(e: Edge, polys: [number, number][][]): Edge[] {
  let parts: [number, number][] = [[0, 1]]; for (const p of polys) { const c = cut(e.ax, e.az, e.bx, e.bz, p); if (c) parts = parts.flatMap(([a, b]) => ([[a, Math.min(b, c[0])], [Math.max(a, c[1]), b]] as [number, number][]).filter(([u, v]) => v - u > 1e-6)); }
  const L = Math.hypot(e.bx - e.ax, e.bz - e.az); return parts.filter(([a, b]) => (b - a) * L > 0.12).map(([a, b]) => ({ ...e, ax: e.ax + (e.bx - e.ax) * a, az: e.az + (e.bz - e.az) * a, bx: e.ax + (e.bx - e.ax) * b, bz: e.az + (e.bz - e.az) * b }));
}
function edgesOf(h: House, k: number): Edge[] {
  const here = h.rooms.map((r, i) => ({ r, i })).filter(({ r }) => lies(r, k)), rounds = here.filter(({ r }) => r.round && r.wall !== 'fence'), square = here.filter(({ r }) => !r.round && r.wall !== 'fence'), out: Edge[] = [];
  // Rooms that touch share the wall between them.
  const lines = new Map<string, { a: number; b: number; i: number; n: number }[]>();
  for (const { r, i } of square) { const { x0, x1, z0, z1 } = roomRect(r); for (const [axis, c, a, b, n] of [['x', z0, x0, x1, -1], ['z', x1, z0, z1, 1], ['x', z1, x0, x1, 1], ['z', x0, z0, z1, -1]] as const) { const key = axis + Math.round(c * 100), l = lines.get(key), v = { a, b, i, n }; if (l) l.push(v); else lines.set(key, [v]); } }
  for (const [key, l] of lines) {
    const c = Number(key.slice(1)) / 100, marks = [...new Set(l.flatMap((q) => [q.a, q.b]))].sort((p, q) => p - q); let last: { from: number; to: number; i: number; o: number; n: number } | undefined;
    const put = (): void => { if (!last) return; const { from, to, i, o, n } = last, x = key[0] === 'x', a = h.rooms[i]!.wall, b = o < 0 ? a : h.rooms[o]!.wall; out.push(...without({ ax: x ? from : c, az: x ? c : from, bx: x ? to : c, bz: x ? c : to, mat: STRENGTH[b] > STRENGTH[a] ? b : a, room: i, other: o, nx: x ? 0 : n, nz: x ? n : 0 }, rounds.map((q) => outline(q.r)))); last = undefined; };
    for (let m = 0; m + 1 < marks.length; m++) { const from = marks[m]!, to = marks[m + 1]!, on = l.filter((q) => q.a <= from + 1e-6 && q.b >= to - 1e-6); if (!on.length) { put(); continue; } const { i, n } = on[0]!, o = on.find((q) => q.i !== i)?.i ?? -1; if (last && last.i === i && last.o === o) last.to = to; else { put(); last = { from, to, i, o, n }; } } put();
  }
  for (const { r, i } of rounds) { const p = outline(r); for (let s = 0; s < 8; s++) { const [ax, az] = p[s]!, [bx, bz] = p[(s + 1) % 8]!, mx = (ax + bx) / 2, mz = (az + bz) / 2, nx = (mx - r.x) / (r.w / 2), nz = (mz - r.z) / (r.w / 2); if (rounds.some((q) => q.i < i && within(q.r, mx + nx * 0.2, mz + nz * 0.2))) continue; const o = here.find((q) => q.i !== i && q.r.wall !== 'fence' && within(q.r, mx + nx * 0.3, mz + nz * 0.3)); out.push({ ax, az, bx, bz, mat: r.wall, room: i, other: o?.i ?? -1, nx, nz, arc: [r.x, r.z, r.w / 2] }); } }
  if (!k) for (const { r, i } of here) if (r.wall === 'fence') { const p = outline(r), n = p.length, solid = here.filter((q) => q.r.wall !== 'fence').map((q) => outline(q.r, 0.06)); for (let s = 0; s < n; s++) { const [ax, az] = p[s]!, [bx, bz] = p[(s + 1) % n]!, mx = (ax + bx) / 2 - r.x, mz = (az + bz) / 2 - r.z, l = Math.hypot(mx, mz) || 1; out.push(...without({ ax, az, bx, bz, mat: 'fence', room: i, other: -1, nx: mx / l, nz: mz / l }, solid)); } }
  return out;
}
/** Height of a doorway and of the two edges of a window on a storey of some height. */
export const DOORWAY = 2.05;
const holeOf = (g: HouseGap, tall: number): [number, number] => (g.kind === 'door' ? [0, Math.min(DOORWAY, tall - 0.2)] : g.kind === 'arch' ? [0, Math.min(2.3 + 0.12 * g.wide, tall - 0.15)] : [Math.min(0.95, tall * 0.4), Math.min(1.95 + Math.max(0, tall - 2.8) * 0.7, tall - 0.3)]);

// ---------------------------------------------------------------- everything that stands
export interface HouseRoof { room: number; shape: RoofShape; cover: RoofCover; x: number; z: number; w: number; d: number; y: number; rise: number; along: 'x' | 'z'; round?: 1 }
export interface HouseShape {
  /** Middle of the plan. Everything below is measured from it. */ mid: [number, number]; w: number; d: number; /** Height of the highest wall. */ h: number;
  walls: HouseWall[]; /** Floors above the ground, landings in upper doorways and flights. */ floors: Surface[]; /** What nobody walks through on the ground: low stairs, hearths, pillars. */ blocks: Rect[];
  posts: { x: number; z: number; y0: number; y1: number; room: number }[]; roofs: HouseRoof[]; ledges: HouseLedge[]; stairs: HouseStair[]; fires: HouseFire[];
}
const flat = (r: Rect, y: number): Surface => ({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y0: y, y1: y });
/** What is left of a rectangle round a hole in it. */
function round(r: Rect, o: Rect): Rect[] {
  if (o.x1 <= r.x0 || o.x0 >= r.x1 || o.z1 <= r.z0 || o.z0 >= r.z1) return [r]; const a = Math.max(r.x0, o.x0), b = Math.min(r.x1, o.x1);
  return [{ ...r, x1: a }, { ...r, x0: b }, { x0: a, x1: b, z0: r.z0, z1: o.z0 }, { x0: a, x1: b, z0: o.z1, z1: r.z1 }].filter((q) => q.x1 - q.x0 > 0.15 && q.z1 - q.z0 > 0.15);
}
/** How steep a roof of each kind is laid where nobody says otherwise, and the least that sheds the rain. */
export const PITCH: Record<RoofCover, number> = { thatch: 1, shingle: 0.8, slate: 0.75, tile: 0.65, turf: 0.45 };
const SHEDS: Record<RoofCover, number> = { thatch: 0.75, shingle: 0.5, slate: 0.45, tile: 0.4, turf: 0.25 };
export const ridgeOf = (r: HouseRoom): 'x' | 'z' => r.along ?? (r.w >= r.d ? 'x' : 'z');
export const riseOf = (r: HouseRoom): number => { const along = ridgeOf(r), across = r.round ? r.w / 2 : r.roof === 'shed' ? (along === 'x' ? r.d : r.w) * 0.6 : (r.roof === 'hip' ? Math.min(r.w, r.d) : along === 'z' ? r.w : r.d) / 2; return r.roof === 'none' || r.roof === 'flat' ? 0 : r.roof === 'dome' ? r.w * 0.45 : Math.min(7, across * (r.pitch ?? PITCH[r.cover]) * (r.roof === 'cone' ? 1.5 : 1)); };
/** Whether something else of the building stands on a room and how much of it that covers. */
export function covered(h: House, i: number): number { const r = h.rooms[i]!, k = topOf(r); let n = 0, on = 0; for (let a = 0.5; a < 6; a++) for (let b = 0.5; b < 6; b++) { const x = r.x + (a / 6 - 0.5) * r.w, z = r.z + (b / 6 - 0.5) * r.d; if (!within(r, x, z)) continue; n++; if (h.rooms.some((o) => o.low === k && o.wall !== 'fence' && within(o, x, z))) on++; } return on / Math.max(1, n); }
/** Where the pillars of a room stand: in one or two rows along its longer side. */
export function pillarsOf(r: HouseRoom): [number, number][] {
  const n = r.pillars ?? 0; if (!n) return []; const long = r.w >= r.d, L = long ? r.w : r.d, S = long ? r.d : r.w, rows = n >= 4 && S > 6 ? 2 : 1, each = Math.ceil(n / rows), out: [number, number][] = [];
  for (let a = 0; a < rows; a++) for (let b = 0; b < each && out.length < n; b++) { const u = ((b + 1) / (each + 1) - 0.5) * L, v = rows === 1 ? 0 : (a ? 1 : -1) * S / 6; out.push(long ? [r.x + u, r.z + v] : [r.x + v, r.z + u]); } return out;
}

/** Everything about a plan that has been raised so far. up says for each room how far it has come, 1 when it is finished. A plan without it stands whole. */
export function houseShape(h: House, up?: readonly number[]): HouseShape {
  const mid = middleOf(h), b = boundsOf(h), [mx, mz] = mid, go = (i: number): number => up?.[i] ?? (up ? 0 : 1), done = (i: number): boolean => go(i) >= 0.999, stands = (i: number): boolean => go(i) >= 0.5;
  const walls: HouseWall[] = [], floors: Surface[] = [], blocks: Rect[] = [], posts: HouseShape['posts'] = [], high = Math.max(1, ...h.rooms.map(topOf)), loose = h.gaps.map(() => true);
  for (let k = 0; k < high; k++) for (const e of edgesOf(h, k)) {
    if (!stands(e.room) && !(e.other >= 0 && stands(e.other))) continue; const len = Math.hypot(e.bx - e.ax, e.bz - e.az), y0 = k * h.tall, holes: HouseHole[] = [];
    for (const [n, g] of h.gaps.entries()) {
      if ((g.at ?? 0) !== k || !loose[n]) continue; const t = ((g.x - e.ax) * (e.bx - e.ax) + (g.z - e.az) * (e.bz - e.az)) / len, off = Math.hypot(e.ax + ((e.bx - e.ax) * t) / len - g.x, e.az + ((e.bz - e.az) * t) / len - g.z); if (off > 0.35 || t < 0.3 || t > len - 0.3) continue;
      const w = Math.min(g.wide, len - 0.3), m = Math.max(w / 2 + 0.12, Math.min(len - w / 2 - 0.12, t)), [lo, hi] = holeOf(g, h.tall); if (holes.some((o) => o.a < m + w / 2 && o.b > m - w / 2)) continue; loose[n] = false; holes.push({ a: m - w / 2, b: m + w / 2, y0: lo, y1: hi, kind: g.kind, gap: n });
    }
    walls.push({ ...e, ax: e.ax - mx, bx: e.bx - mx, az: e.az - mz, bz: e.bz - mz, ...(e.arc ? { arc: [e.arc[0] - mx, e.arc[1] - mz, e.arc[2]] } : {}), len, y0, y1: y0 + (e.mat === 'fence' ? FENCE : h.tall), storey: k, holes: holes.sort((p, q) => p.a - q.a) });
  }
  const rel = (r: Rect): Rect => ({ x0: r.x0 - mx, x1: r.x1 - mx, z0: r.z0 - mz, z1: r.z1 - mz });
  for (const [i, r] of h.rooms.entries()) {
    if (r.wall === 'fence' || !stands(i)) continue; const low = r.low ?? 0, top = topOf(r), wells = h.stairs.filter((s) => s.room === i);
    for (const [x, z] of pillarsOf(r)) posts.push({ x: x - mx, z: z - mz, y0: low * h.tall, y1: top * h.tall, room: i });
    if (r.wall === 'posts') { const p = outline(r); for (let s = 0; s < p.length; s++) { const [ax, az] = p[s]!, [bx, bz] = p[(s + 1) % p.length]!, L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 2.4)); for (let q = 0; q < n; q++) { const x = ax + ((bx - ax) * q) / n, z = az + ((bz - az) * q) / n; if (!h.gaps.some((g) => g.kind !== 'window' && Math.hypot(g.x - x, g.z - z) < g.wide / 2 + 0.35) && !h.rooms.some((o, j) => j !== i && o.wall !== 'fence' && lies(o, low) && within(o, x, z, 0.3))) posts.push({ x: x - mx, z: z - mz, y0: low * h.tall, y1: top * h.tall, room: i }); } } }
    if (!done(i)) continue;
    for (let k = Math.max(1, low); k <= top; k++) {
      // The roof of a room that ends in a terrace is a floor like any other.
      if (k === top && (r.roof !== 'flat' || covered(h, i) > 0.95)) continue; const { x0, x1, z0, z1 } = roomRect(r, -IN), q = r.w / 2 - IN; let parts: Rect[] = r.round ? [{ x0: r.x - q, x1: r.x + q, z0: r.z - q * 0.41, z1: r.z + q * 0.41 }, { x0: r.x - q * 0.7, x1: r.x + q * 0.7, z0: r.z - q * 0.8, z1: r.z - q * 0.41 }, { x0: r.x - q * 0.7, x1: r.x + q * 0.7, z0: r.z + q * 0.41, z1: r.z + q * 0.8 }] : [{ x0, x1, z0, z1 }];
      for (const s of h.stairs) if (s.from === k - 1) parts = parts.flatMap((p) => round(p, s));
      for (const [j, o] of h.rooms.entries()) if (j !== i && o.wall !== 'fence' && lies(o, k) && (o.round && !r.round || k === top)) parts = parts.flatMap((p) => round(p, roomRect(o, IN)));
      for (const p of parts) floors.push(flat(rel(p), k * h.tall));
    }
    for (const s of wells) {
      const y = s.from * h.tall, f: Surface = { ...rel(s), y0: s.dir > 0 ? y : y + h.tall, y1: s.dir > 0 ? y + h.tall : y, axis: s.axis }; floors.push(f); if (s.from) continue;
      // Nobody walks where a stair hangs lower than a head.
      const lo = 0.5 / h.tall, hi = Math.min(1, 2.1 / h.tall), [p, q] = s.dir > 0 ? [lo, hi] : [1 - hi, 1 - lo], r0 = rel(s); blocks.push(s.axis === 'x' ? { ...r0, x0: f.x0 + (f.x1 - f.x0) * p, x1: f.x0 + (f.x1 - f.x0) * q } : { ...r0, z0: f.z0 + (f.z1 - f.z0) * p, z1: f.z0 + (f.z1 - f.z0) * q });
    }
  }
  // A landing in every upper doorway joins what lies on both sides of it.
  for (const w of walls) if (w.storey) for (const o of w.holes) if (o.kind !== 'window') { const t = (o.a + o.b) / 2 / w.len, x = w.ax + (w.bx - w.ax) * t, z = w.az + (w.bz - w.az) * t, s = (o.b - o.a) / 2 - 0.1, slant = Math.abs(w.nx * w.nz) > 0.1, ex = slant ? 0.55 : w.nx ? 0.32 : s, ez = slant ? 0.55 : w.nz ? 0.32 : s; floors.push(flat({ x0: x - ex, x1: x + ex, z0: z - ez, z1: z + ez }, w.y0)); }
  const whole = h.rooms.every((_r, i) => done(i)), ledges = whole ? (h.ledges ?? []).map((l) => ({ ...l, ...rel(l) })) : [], fires = (h.fires ?? []).filter((f) => done(f.room)).map((f) => ({ ...f, x: f.x - mx, z: f.z - mz }));
  for (const l of ledges) floors.push(flat(l, l.at * h.tall));
  for (const p of posts) if (!p.y0) blocks.push({ x0: p.x - 0.1, x1: p.x + 0.1, z0: p.z - 0.1, z1: p.z + 0.1 });
  const roofs: HouseRoof[] = h.rooms.flatMap((r, i) => (r.wall === 'fence' || r.roof === 'none' || go(i) < 0.72 || covered(h, i) > 0.95 ? [] : [{ room: i, shape: r.roof, cover: r.cover, x: r.x - mx, z: r.z - mz, w: r.w, d: r.d, y: topOf(r) * h.tall, rise: riseOf(r), along: ridgeOf(r), ...(r.round ? { round: 1 as const } : {}) }]));
  return { mid, w: b.x1 - b.x0, d: b.z1 - b.z0, h: Math.max(h.tall, ...h.rooms.map((r) => (r.wall === 'fence' ? 0 : topOf(r) * h.tall))), walls, floors, blocks, posts, roofs, ledges, stairs: h.stairs.filter((s) => done(s.room)).map((s) => ({ ...s, ...rel(s) })), fires };
}
const kept = new WeakMap<House, { key: string; shape: HouseShape }>();
/** The same, reckoned once for as long as nothing about the building changes. A plan is never altered in place, only replaced. */
export function shapeOfHouse(h: House, up?: readonly number[]): HouseShape { const key = up ? up.map((v) => (v >= 0.999 ? 3 : v >= 0.72 ? 2 : v >= 0.5 ? 1 : 0)).join('') : ''; const old = kept.get(h); if (old?.key === key) return old.shape; const shape = houseShape(h, up); kept.set(h, { key, shape }); return shape; }

// ---------------------------------------------------------------- as it stands in the world
type Housed = Pick<StructureView, 'plan' | 'up' | 'sag'>;
/** From here on a room is no longer a room but what is left of one. */
export const DOWN = 1.5;
/** How far each room stands. One that came down is as good as never raised. */
export const uprightOf = (st: Housed): number[] | undefined => { const n = st.plan?.rooms.length ?? 0; let whole = true; const out: number[] = []; for (let i = 0; i < n; i++) { const v = (st.sag?.[i] ?? 0) >= DOWN ? 0 : st.up?.[i] ?? 1; if (v < 0.999) whole = false; out.push(v); } return whole ? undefined : out; };
/** Everything of a building that stands just now. */
export const standing = (st: Housed): HouseShape => shapeOfHouse(st.plan!, uprightOf(st));
/** From the ground of the world into the plan of a building, and back. */
export const intoPlan = (st: Pick<StructureView, 'plan' | 'pos' | 'yaw'>, x: number, z: number): [number, number] => { const [mx, mz] = middleOf(st.plan!), dx = x - st.pos[0], dz = z - st.pos[2], c = Math.cos(st.yaw), s = Math.sin(st.yaw); return [dx * c - dz * s + mx, dx * s + dz * c + mz]; };
export const outOfPlan = (st: Pick<StructureView, 'plan' | 'pos' | 'yaw'>, x: number, z: number): [number, number] => { const [mx, mz] = middleOf(st.plan!), a = x - mx, b = z - mz, c = Math.cos(st.yaw), s = Math.sin(st.yaw); return [st.pos[0] + a * c + b * s, st.pos[2] - a * s + b * c]; };
/** The room of a building over a spot of the world, or -1. */
export const roomOver = (st: Pick<StructureView, 'plan' | 'pos' | 'yaw'>, x: number, z: number, storey = 0): number => roomAt(st.plan!, ...intoPlan(st, x, z), storey);
/** Whether a room has walls all round and a roof or another room over it, so that one can be inside of it. */
export const enclosed = (r: HouseRoom): boolean => r.wall !== 'fence' && r.wall !== 'posts';
/** Whether somebody could live there: a house, a hut, or a building with a room that is closed, roofed, finished and upright. */
export const isHome = (st: Pick<StructureView, 'kind' | 'plan' | 'up' | 'sag'>): boolean => st.kind === 'house' || st.kind === 'hut' || st.kind === 'building' && !!st.plan?.rooms.some((r, i) => enclosed(r) && (r.roof !== 'none' || covered(st.plan!, i) > 0.5) && (st.up?.[i] ?? 1) >= 0.999 && (st.sag?.[i] ?? 0) < DOWN);
/** Where a door of any building lies on the ground, or a spot so many metres out of it. Negative values lie within. */
export function doorSpot(st: Pick<StructureView, 'pos' | 'yaw' | 'w' | 'd'>, d: StructureView['doors'][number], out = 0): [number, number] {
  const sign = d.side === 0 || d.side === 3 ? -1 : 1, [lx, lz] = d.at ? [d.at[0] + d.out![0] * out, d.at[1] + d.out![1] * out] : d.side % 2 === 0 ? [d.offset, sign * (st.d / 2 + out)] : [sign * (st.w / 2 + out), d.offset], c = Math.cos(st.yaw), s = Math.sin(st.yaw);
  return [st.pos[0] + lx * c + lz * s, st.pos[2] - lx * s + lz * c];
}
/** The way out of a door, as a direction of the world. */
export const doorOut = (st: Pick<StructureView, 'pos' | 'yaw' | 'w' | 'd'>, d: StructureView['doors'][number]): [number, number] => { const [a, b] = doorSpot(st, d), [x, z] = doorSpot(st, d, 1); return [x - a, z - b]; };

/** Which room is to be raised next: the ground before what rests on it, yards last. -1 when everything stands. */
export function nextRoom(st: Pick<StructureView, 'plan' | 'up' | 'sag'>): number {
  const h = st.plan!, up = st.up; if (!up) return -1; const l = h.rooms.map((r, i) => ({ r, i })).filter(({ i }) => (up[i] ?? 1) < 0.999 && (st.sag?.[i] ?? 0) < DOWN); return l.sort((a, b) => Number(a.r.wall === 'fence') - Number(b.r.wall === 'fence') || (a.r.low ?? 0) - (b.r.low ?? 0) || Number((up[b.i] ?? 0) > 0) - Number((up[a.i] ?? 0) > 0) || a.i - b.i)[0]?.i ?? -1;
}
/** Rooms that rest on one or more others, however far up. */
export function above(h: House, from: Iterable<number>): Set<number> {
  const out = new Set(from); for (let more = true; more;) { more = false; for (const [i, r] of h.rooms.entries()) if (!out.has(i) && r.low && [...out].some((j) => { const o = h.rooms[j]!; return o.wall !== 'fence' && topOf(o) === r.low && Math.abs(o.x - r.x) < (o.w + r.w) / 2 - 0.3 && Math.abs(o.z - r.z) < (o.d + r.d) / 2 - 0.3; })) { out.add(i); more = true; } } return out;
}
/** The same plan turned by quarters about its middle, which then lies at a point of another plan. */
export function turnedPlan(h: House, quarters: number, x: number, z: number): House {
  const k = ((quarters % 4) + 4) % 4, [mx, mz] = middleOf(h), to = (a: number, b: number): [number, number] => { let p = a - mx, q = b - mz; for (let i = 0; i < k; i++) [p, q] = [q, -p]; return [x + p, z + q]; }, odd = k % 2 === 1, axis = (a: 'x' | 'z'): 'x' | 'z' => (odd ? (a === 'x' ? 'z' : 'x') : a), rect = <T extends Rect>(r: T): T => { const [a, b] = to(r.x0, r.z0), [c, d] = to(r.x1, r.z1); return { ...r, x0: Math.min(a, c), x1: Math.max(a, c), z0: Math.min(b, d), z1: Math.max(b, d) }; };
  return { ...h, rooms: h.rooms.map((r) => { const [a, b] = to(r.x, r.z); return { ...r, x: a, z: b, ...(odd ? { w: r.d, d: r.w } : {}), ...(r.along ? { along: axis(r.along) } : odd && r.roof !== 'none' ? { along: axis(ridgeOf(r)) } : {}) }; }), gaps: h.gaps.map((g) => { const [a, b] = to(g.x, g.z); return { ...g, x: a, z: b }; }),
    stairs: h.stairs.map((s) => { const [p] = to(0, 0), [q] = to(1, 0), [, u] = to(0, 0), [, v] = to(0, 1), along = s.axis === 'x' ? (odd ? to(1, 0)[1] - to(0, 0)[1] : q - p) : odd ? to(0, 1)[0] - to(0, 0)[0] : v - u; return { ...rect(s), axis: axis(s.axis), dir: (along > 0 ? s.dir : -s.dir) as 1 | -1 }; }),
    ...(h.ledges ? { ledges: h.ledges.map(rect) } : {}), ...(h.fires ? { fires: h.fires.map((f) => { const [a, b] = to(f.x, f.z), n = ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const)[f.side]; let p: number = n[0], q: number = n[1]; for (let i = 0; i < k; i++) [p, q] = [q, -p]; return { ...f, x: a, z: b, side: (p > 0.5 ? 1 : p < -0.5 ? 3 : q > 0.5 ? 2 : 0) as 0 | 1 | 2 | 3 }; }) } : {}) };
}

// ---------------------------------------------------------------- can it be, and will it hold
/** Which rooms and storeys somebody can come to from the open ground. */
export function reached(h: House, up?: readonly number[]): Set<string> {
  const { walls, mid: [mx, mz] } = houseShape(h, up), next = new Map<string, string[]>(), tie = (a: string, b: string): void => { for (const [p, q] of [[a, b], [b, a]] as const) { const l = next.get(p); if (l) l.push(q); else next.set(p, [q]); } }, key = (i: number, k: number): string => i + ':' + k;
  const beyond = (x: number, z: number, k: number): string => { const i = roomAt(h, x, z, k); if (i >= 0) return key(i, k); if (!k) return 'out'; const l = (h.ledges ?? []).findIndex((q) => q.at === k && x > q.x0 - 0.35 && x < q.x1 + 0.35 && z > q.z0 - 0.35 && z < q.z1 + 0.35); if (l >= 0) return 'l' + l; const t = h.rooms.findIndex((r) => topOf(r) === k && r.roof === 'flat' && within(r, x, z)); return t >= 0 ? key(t, k) : 'air'; };
  for (const w of walls) { const open = w.mat === 'posts' ? [{ a: 0, b: w.len }] : w.holes.filter((o) => o.kind !== 'window'); for (const o of open) { const t = (o.a + o.b) / 2 / w.len, x = w.ax + (w.bx - w.ax) * t + mx, z = w.az + (w.bz - w.az) * t + mz; tie(beyond(x + w.nx * 0.4, z + w.nz * 0.4, w.storey), beyond(x - w.nx * 0.4, z - w.nz * 0.4, w.storey)); } }
  // Where no wall stands yet, one walks straight in.
  if (up) for (const i of h.rooms.keys()) if ((up[i] ?? 0) < 0.5 && !h.rooms[i]!.low) tie('out', key(i, 0));
  for (const s of h.stairs) { const hi = s.dir > 0, x = s.axis === 'x' ? (hi ? s.x1 + 0.4 : s.x0 - 0.4) : (s.x0 + s.x1) / 2, z = s.axis === 'z' ? (hi ? s.z1 + 0.4 : s.z0 - 0.4) : (s.z0 + s.z1) / 2; tie(key(s.room, s.from), beyond(x, z, s.from + 1)); } const seen = new Set(['out']), due = ['out']; while (due.length) for (const n of next.get(due.pop()!) ?? []) if (n !== 'air' && !seen.has(n)) { seen.add(n); due.push(n); } return seen;
}
const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth'];
export const calledRoom = (h: House, i: number): string => { const r = h.rooms[i]!, same = r.use ? h.rooms.filter((o) => o.use === r.use) : []; return !r.use ? 'room ' + (i + 1) : 'the ' + (same.length > 1 ? NTH[same.indexOf(r)] + ' ' : '') + r.use; };
/** How much of a room above the ground rests on something, and the way across to where it does not. */
export function resting(h: House, i: number): { share: number; reach: number } {
  const r = h.rooms[i]!, k = r.low ?? 0; if (!k) return { share: 1, reach: 0 }; const n = 8; let on = 0, all = 0, reach = 0; const base: [number, number][] = [], free: [number, number][] = [];
  for (let a = 0; a <= n; a++) for (let b = 0; b <= n; b++) { const x = r.x + (a / n - 0.5) * (r.w - 0.2), z = r.z + (b / n - 0.5) * (r.d - 0.2); if (!within(r, x, z)) continue; all++; if (h.rooms.some((o, j) => j !== i && o.wall !== 'fence' && lies(o, k - 1) && within(o, x, z, 0.35))) { on++; base.push([x, z]); } else free.push([x, z]); }
  for (const [x, z] of free) reach = Math.max(reach, base.length ? Math.min(...base.map(([p, q]) => Math.hypot(p - x, q - z))) : 99); return { share: on / Math.max(1, all), reach };
}
/** What makes a plan impossible, in plain words. Empty when it can be raised. */
export function flaws(h: House): string[] {
  const out: string[] = [], M = HOUSE_MOST, solid = h.rooms.map((r, i) => ({ r, i })).filter(({ r }) => r.wall !== 'fence'); if (!solid.length) return ['There is no room in it.'];
  if (h.rooms.length > M.rooms) out.push('More than ' + M.rooms + ' rooms are too many for one building.'); const b = boundsOf(h); if (Math.max(b.x1 - b.x0, b.z1 - b.z0) > M.across) out.push('It would be more than ' + M.across + ' metres long.');
  if (h.rooms.reduce((n, r) => n + (r.wall === 'fence' ? 0.2 : r.up) * r.w * r.d, 0) > M.area) out.push('All its floors together are more than ' + M.area + ' square metres.');
  for (const { r, i } of solid) { const name = cap(calledRoom(h, i)), least = r.use === 'passage' ? 1 : M.least; if (Math.min(r.w, r.d) < least) out.push(name + ' is narrower than ' + least + ' metres.'); if (Math.max(r.w, r.d) > M.side) out.push(name + ' is longer than ' + M.side + ' metres.'); if (topOf(r) > M.storeys) out.push(name + ' would be more than ' + M.storeys + ' storeys high.'); }
  for (const { r, i } of solid) for (const { r: o, i: j } of solid) { if (j <= i || !Array.from({ length: M.storeys }, (_, k) => k).some((k) => lies(r, k) && lies(o, k))) continue; const dx = Math.min(r.x + r.w / 2, o.x + o.w / 2) - Math.max(r.x - r.w / 2, o.x - o.w / 2), dz = Math.min(r.z + r.d / 2, o.z + o.d / 2) - Math.max(r.z - r.d / 2, o.z - o.d / 2); if (dx < 0.13 || dz < 0.13) continue; if (r.round && o.round ? Math.hypot(r.x - o.x, r.z - o.z) < (r.w + o.w) / 2 - 0.1 : !!r.round === !!o.round || within(r.round ? o : r, (r.round ? r : o).x, (r.round ? r : o).z, -(r.round ? r : o).w / 2)) out.push(cap(calledRoom(h, i)) + ' and ' + calledRoom(h, j) + ' lie in the same place.'); }
  for (const { i } of solid) { const { share, reach } = resting(h, i); if (share < 0.12) out.push('Nothing carries ' + calledRoom(h, i) + '.'); else if (reach > 5) out.push(cap(calledRoom(h, i)) + ' reaches ' + reach.toFixed(0) + ' metres out over nothing.'); }
  if (out.length) return out; const at = reached(h);
  for (const { r, i } of solid) for (let k = r.low ?? 0; k < topOf(r); k++) if (!at.has(i + ':' + k)) { out.push(k ? 'There is no way up to ' + (r.low === k ? calledRoom(h, i) : 'the ' + (['', 'first', 'second', 'third', 'fourth'][k - (r.low ?? 0)] ?? 'next') + ' upper floor of ' + calledRoom(h, i)) + '.' : 'There is no way into ' + calledRoom(h, i) + '.'); break; }
  return out;
}
/** A weakness of a plan. It can be raised all the same, and time will show it. */
export interface Weak { room: number; kind: 'span' | 'load' | 'slender' | 'reach' | 'gaps' | 'rain'; /** Above 0, and 1 for twice what it can bear. */ by: number; text: string }
const SPAN: Record<RoomWall, number> = { timber: 6.6, stone: 7, clay: 5.4, wattle: 4.6, posts: 6, fence: 99 }, BEARS: Record<RoomWall, number> = { timber: 3, stone: 5, clay: 2, wattle: 1, posts: 2, fence: 1 }, LEAN: Record<RoomWall, number> = { timber: 3.4, stone: 4.6, clay: 2.4, wattle: 1.8, posts: 2, fence: 99 };
/** The widest stretch of roof or floor in a room that nothing carries from below. */
export const spanOf = (r: HouseRoom): number => { const S = Math.min(r.w, r.d), n = r.pillars ?? 0; return !n ? S * (r.roof === 'dome' && r.wall === 'stone' ? 0.6 : r.truss ? 0.7 : 1) : n >= 4 && S > 6 ? S / 2.6 : S / 1.9; };
export function weaknesses(h: House): Weak[] {
  const out: Weak[] = [], { walls } = houseShape(h);
  for (const [i, r] of h.rooms.entries()) {
    if (r.wall === 'fence') continue; const name = calledRoom(h, i), put = (kind: Weak['kind'], by: number, text: string): void => { if (by > 0.02) out.push({ room: i, kind, by, text }); };
    const span = spanOf(r), m = SPAN[r.wall]; put('span', span / m - 1, 'The beams over ' + name + ' reach ' + span.toFixed(1) + ' metres without a pillar under them.');
    let tall = topOf(r); for (const o of h.rooms) if (o !== r && (o.low ?? 0) >= tall && o.wall !== 'fence' && Math.abs(o.x - r.x) < (o.w + r.w) / 2 - 0.3 && Math.abs(o.z - r.z) < (o.d + r.d) / 2 - 0.3) tall = Math.max(tall, topOf(o));
    const floors = tall - (r.low ?? 0); put('load', floors / BEARS[r.wall] - 1, r.wall === 'posts' ? 'Mere posts carry ' + floors + ' storeys at ' + name + '.' : 'Walls of ' + r.wall + ' carry ' + floors + ' storeys at ' + name + '.');
    const free = (topOf(r) * h.tall) / Math.min(r.w, r.d); put('slender', (free / LEAN[r.wall] - 1) * 1.2, cap(name) + ' stands ' + (topOf(r) * h.tall).toFixed(0) + ' metres high on ' + Math.min(r.w, r.d).toFixed(1) + ' of ground.');
    const { share, reach } = resting(h, i); if (share < 0.98 && reach > 1) put('reach', (reach - 1) / 1.6, cap(name) + ' hangs ' + reach.toFixed(1) + ' metres out over the ground.');
    const own = walls.filter((w) => w.room === i || w.other === i), long = own.reduce((n, w) => n + w.len, 0), open = own.reduce((n, w) => n + w.holes.reduce((q, o) => q + o.b - o.a, 0), 0); if (r.wall !== 'posts') put('gaps', (open / Math.max(1, long) - 0.5) * 2, 'So much of the walls of ' + name + ' is doors and windows that little is left to carry.');
    if (r.roof !== 'none' && r.roof !== 'dome' && covered(h, i) < 0.95) { const p = r.roof === 'flat' ? (r.wall === 'stone' || r.wall === 'clay' ? 0.1 : 0.04) : r.pitch ?? PITCH[r.cover], least = r.roof === 'flat' && r.cover !== 'thatch' ? 0.1 : SHEDS[r.cover]; put('rain', 1 - p / least, 'The roof of ' + name + ' is too flat for ' + (r.cover === 'tile' ? 'tiles' : r.cover) + ', and rain will stand on it.'); }
  }
  return out;
}
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- what it costs
export interface Bill { timber: number; stone: number; clay: number; cover: number; hours: number }
/** For every square metre of wall. */
const PER: Record<RoomWall, Omit<Bill, 'cover'>> = { timber: { timber: 2.6, stone: 0, clay: 0, hours: 0.2 }, stone: { timber: 0.3, stone: 7, clay: 1, hours: 0.42 }, clay: { timber: 0.4, stone: 0.6, clay: 6, hours: 0.26 }, wattle: { timber: 1.5, stone: 0, clay: 2.4, hours: 0.19 }, posts: { timber: 0.6, stone: 0, clay: 0, hours: 0.06 }, fence: { timber: 1.4, stone: 0, clay: 0, hours: 0.15 } };
const OVER: Record<RoofCover, Omit<Bill, 'hours'>> = { thatch: { timber: 1.9, stone: 0, clay: 0, cover: 0.75 }, shingle: { timber: 3.2, stone: 0, clay: 0, cover: 0 }, slate: { timber: 2.4, stone: 3.4, clay: 0, cover: 0 }, tile: { timber: 2.2, stone: 0, clay: 3.4, cover: 0 }, turf: { timber: 2.6, stone: 0, clay: 0.8, cover: 0.45 } };
const NOTHING = (): Bill => ({ timber: 0, stone: 0, clay: 0, cover: 0, hours: 0 });
/** Material and hours of each room. A wall between two rooms belongs to whichever is raised first. */
export function billsOf(h: House): Bill[] {
  const { walls } = houseShape(h), out = h.rooms.map(NOTHING), add = (i: number, b: Partial<Bill>, n: number): void => { for (const [k, v] of Object.entries(b) as [keyof Bill, number][]) out[i]![k] += v * n; };
  for (const w of walls) add(w.other >= 0 ? Math.min(w.room, w.other) : w.room, PER[w.mat], (w.len - w.holes.reduce((n, o) => n + (o.b - o.a) * ((o.y1 - o.y0) / h.tall), 0)) * (w.y1 - w.y0) * (1 + 0.12 * w.storey));
  for (const [i, r] of h.rooms.entries()) { if (r.wall === 'fence') continue; const area = r.w * r.d * (r.round ? 0.83 : 1); add(i, { timber: 2, hours: 0.22 }, area * (r.up - 1 + (r.low ? 1 : 0))); add(i, { timber: 7, hours: 0.6 }, (r.pillars ?? 0) * r.up); if (r.truss) add(i, { timber: 0.9, hours: 0.07 }, area * r.up); if (r.roof !== 'none' && covered(h, i) < 0.95) { const slope = Math.sqrt(1 + (r.roof === 'flat' ? 0 : r.roof === 'dome' ? 1.4 : (r.pitch ?? PITCH[r.cover]) ** 2)); if (r.roof === 'dome' && r.wall === 'stone') add(i, { stone: 6, clay: 1.4, timber: 0.6, hours: 0.7 }, area * slope); else add(i, { ...OVER[r.cover], hours: 0.2 + (r.roof === 'hip' || r.round ? 0.08 : 0) }, area * slope * 0.8); } }
  for (const s of h.stairs) add(s.room, s.ladder ? { timber: 5, hours: 0.7 } : { timber: 14, hours: 2.4 }, 1); for (const f of h.fires ?? []) add(f.room, { stone: 42, clay: 5, hours: 2 }, 1);
  for (const l of h.ledges ?? []) add(h.rooms.length - 1, { timber: 3.4, hours: 0.5 }, (l.x1 - l.x0) * (l.z1 - l.z0)); return out;
}
export const totalOf = (l: readonly Bill[]): Bill => l.reduce((a, b) => ({ timber: a.timber + b.timber, stone: a.stone + b.stone, clay: a.clay + b.clay, cover: a.cover + b.cover, hours: a.hours + b.hours }), NOTHING());
/** How well the walls keep the cold out, 0 for none to 1 for thick ones. */
export const snug = (r: HouseRoom): number => ({ timber: 0.8, stone: 0.75, clay: 0.95, wattle: 0.6, posts: 0.12, fence: 0 })[r.wall] * (r.roof === 'none' ? 0.1 : r.cover === 'thatch' || r.cover === 'turf' ? 1 : 0.85);
/** How readily it burns, 1 for a hut of boards under thatch. */
export const burns = (h: House): number => { let n = 0, all = 0; for (const r of h.rooms) { if (r.wall === 'fence') continue; const a = r.w * r.d; all += a; n += a * (0.65 * { timber: 1, wattle: 0.9, clay: 0.3, stone: 0.1, posts: 0.8, fence: 0 }[r.wall] + 0.35 * { thatch: 1, shingle: 0.8, turf: 0.35, slate: 0.3, tile: 0.3 }[r.cover]); } return n / Math.max(1, all); };
