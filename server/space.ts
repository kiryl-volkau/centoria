// Walls, openings, footing, routes, sight and hearing. All of it reads the same terrain and structures.
import { beyond, blocked } from '../shared/beyond.ts';
import type { Id, Vec3 } from '../shared/units.ts';
import { deepBlocked, deepSees, inDeeps, slotOf } from '../shared/deeps.ts';
import { BEYOND } from './beyond-switch.ts';
import { DEEPS } from './deeps-switch.ts';
import type { Terrain } from './terrain.ts';
import type { Store, Structure } from './state.ts';
import { extents } from './catalog.ts';
import { GREAT, THICK, solids } from '../shared/works.ts';
import { doorSpot, enclosed, standing, topOf, uprightOf, roomAt, type House } from '../shared/house.ts';
import { Levels, type Way } from '../shared/levels.ts';
import { Far } from './far.ts';
import { clamp, dist2, turn, yawOf, yawTowards } from './util.ts';

interface Wall { ax: number; az: number; bx: number; bz: number; st: Structure; side: number; open: { from: number; to: number; door?: Structure['doors'][number]; window?: boolean; /** Nothing ever shuts it. */ free?: true }[]; len: number; mark: number; /** In a building with a plan: the storey, how low and how high the wall reaches, and whether one sees over it. */ storey?: number; y0?: number; y1?: number; low?: boolean }
/** Bare ground of one tile. It changes only by digging or new planned ground, so furniture never costs a new survey. */
interface Ground { foot: Uint8Array; high: Float32Array; rev: number }
const TILE = 32, N = 64, STEP = 0.5, MEMO = 1 << 14;
/** Thrown when a way that can wait has had its time. */
const LATER = { later: true };
export const LAND = 1, WATER = 2, BLOCK = 0, EASY = 3;
/** Loose furniture and heaps. Nobody stands there, but whoever has no other way climbs over or squeezes past. */
export const CRAMP = 4;
const WADE = -0.55;
/** Longest way that is looked for step by step, in worlds with endless land. */
export const LEG = 170;
/** Kinds that stop nobody's steps with walls. */
const BARE = new Set<Structure['kind']>(['belltower', 'banner', 'well', 'pier', 'grave', 'bridge', 'road']);
/** Kinds one can never be inside of. */
const OUTSIDE = new Set<Structure['kind']>(['fence', 'pen', 'ruin_wall', 'banner', 'well', 'pier', 'grave', 'rampart', 'bridge', 'road']);
/** Kinds with sides too low or broken to stop sight and sound. */
const LOW = new Set<Structure['kind']>(['fence', 'pen', 'ruin_wall']);
/** Kinds that stand in the way as a whole. */
const SOLID = new Set<Structure['kind']>(['well', 'grave']);
const keyOf = (tx: number, tz: number): number => (tx + 50_000) * 100_000 + tz + 50_000;
const keyAt = (x: number, z: number): number => keyOf(Math.floor(x / TILE), Math.floor(z / TILE));

export class Space {
  private store: Store;
  private terrain: Terrain;
  private walls = new Map<number, Wall[]>();
  private built = new Map<number, Structure[]>();
  private count = -1;
  private tiles = new Map<number, Uint8Array>();
  /** The same tiles with walls and doors but without furniture, which moves far more often than a house does. */
  private bare = new Map<number, Uint8Array>();
  private grounds = new Map<number, Ground>();
  private mark = 0;
  /** What nature gave each tile, by the metre. It never changes, whatever people build on it. */
  private wild = new Map<number, { y: Float32Array; wet: Float32Array; road: Uint8Array }>();
  /** The same by the half metre round halls and passages, whose walls need a closer look: heights of a tile with its rim, then the water. */
  private close = new Map<number, Float64Array>();
  /** How each building stood in the way when the tiles were last looked through, and on which of them. */
  private stood = new Map<Structure, { sign: string; on: number[] }>(); private edit = 0;
  /** Tiles to look at before anybody goes there, the nearest last, and the one that is half done. */
  private ahead: number[] = []; private half: { k: number; tx: number; tz: number; y: Float32Array; wet: Float32Array; road: Uint8Array; row: number; fine: boolean } | undefined; private asked = -1e9;
  private search = new Search();
  /** Floors above the ground. Empty where nothing of the kind stands. */
  readonly levels = new Levels({ ground: (x, z) => this.ground(x, z), flat: (from, to, near) => this.flat(from, to, near), stand: (x, z, max) => this.stand(x, z, max) });
  /** At a fast pace nobody sees the bends of a path, so a good one is enough. */
  set hurry(on: boolean) { this.search.haste = on ? 1.5 : 1.12; this.far.span = on ? 40 : 9; }
  /** The last way that was asked for is a long one and not found yet. Whoever asks again after a moment gets on with it. */
  get pondering(): boolean { return this.far.busy; }
  tide = 0;
  private far: Far;
  /** Height of the water that belongs to a place just now. Only the sea has tides. */
  surface(x: number, z: number): number { return this.terrain.level(x, z) || this.tide; }
  /** How deep the ground lies under still water, negative above it. */
  depth(x: number, z: number): number { return this.terrain.level(x, z) - this.terrain.height(x, z); }

  constructor(store: Store, terrain: Terrain) { this.store = store; this.terrain = terrain; this.far = new Far(terrain, { open: (i, j) => { const f = this.tile(i >> 6, j >> 6)[(j & 63) * N + (i & 63)]!; return f !== BLOCK && f !== WATER; }, stand: (x, z) => (this.footing(x, z) % CRAMP === BLOCK ? this.stand(x, z, 3) : undefined) }); store.near.onBulk = (x, z) => this.shift(x, z); this.rebuild(); }

  rebuild(): void {
    this.memoX?.fill(NaN); this.walls.clear(); this.built.clear(); this.count = this.store.t.structure.size;
    // A locked door or a new hut concerns the tiles it touches. Everything else that was found out about the land stays true.
    const stale = new Set<number>(), { edit } = this.terrain, before = this.stood; this.stood = new Map();
    if (this.edit !== edit) { this.terrain.forget(); for (const [x, z] of this.terrain.since(this.edit)) { const k = keyAt(x + 1, z + 1); this.grounds.delete(k); stale.add(k); } this.edit = edit; }
    const great: Structure[] = []; this.homes.clear();
    for (const st of this.store.t.structure.values()) {
      const r = Math.hypot(st.w, st.d) / 2 + 1, sign = this.signOf(st), on: number[] = []; if (GREAT.has(st.kind) || st.kind === 'building') great.push(st);
      for (let i = Math.floor((st.pos[0] - r) / TILE); i <= Math.floor((st.pos[0] + r) / TILE); i++) for (let j = Math.floor((st.pos[2] - r) / TILE); j <= Math.floor((st.pos[2] + r) / TILE); j++) { const k = keyOf(i, j), l = this.built.get(k); if (l) l.push(st); else this.built.set(k, [st]); on.push(k); }
      const was = before.get(st); before.delete(st); if (was?.sign !== sign) for (const k of [...(was?.on ?? []), ...on]) stale.add(k); this.stood.set(st, { sign, on });
      if (st.kind === 'building') { if (st.plan) this.housed(st); continue; }
      // Whoever raises a frame can still walk through it.
      if (BARE.has(st.kind) || (st.built ?? 1) < 0.5 || (st.breach ?? 0) > 0.6) continue;
      const half: [number, number][] = [[-st.w / 2, -st.d / 2], [st.w / 2, -st.d / 2], [st.w / 2, st.d / 2], [-st.w / 2, st.d / 2]];
      const sides = st.kind === 'ruin_wall' ? [0] : [0, 1, 2, 3];
      for (const side of sides) {
        const p = half[side]!, q = half[(side + 1) % 4]!;
        const [ax, az] = turn(p[0], p[1], st.yaw), [bx, bz] = turn(q[0], q[1], st.yaw);
        const length = side % 2 === 0 ? st.w : st.d;
        // Offsets run along +x for the front and back walls and along +z for the side walls.
        const along = (o: number): number => (side === 0 || side === 1 ? length / 2 + o : length / 2 - o);
        const wall: Wall = { ax: st.pos[0] + ax, az: st.pos[2] + az, bx: st.pos[0] + bx, bz: st.pos[2] + bz, st, side, len: length, mark: 0, open: [
          ...st.doors.filter((d) => d.side === side).map((d) => ({ from: along(d.offset) - d.width / 2, to: along(d.offset) + d.width / 2, door: d })),
          ...st.windows.filter((w) => w.side === side).map((w) => ({ from: along(w.offset) - 0.45, to: along(w.offset) + 0.45, window: true })),
        ] };
        this.lay(wall);
      }
    }
    for (const { on } of before.values()) for (const k of on) stale.add(k);
    let any = false; for (const k of stale) { this.bare.delete(k); any = this.tiles.delete(k) || any; this.far.shift(Math.floor(k / 100_000) - 50_000, (k % 100_000) - 50_000); } if (any) this.search.shift();
    this.levels.build(great);
  }
  /** While nothing else is to be done, the endless land round people is looked at a few rows at a time. Whoever sets out then finds it known, and nobody has to wait for it. */
  prepare(at: () => Vec3[], until: number): void {
    const { wide } = this.terrain, G = TILE + 3; if (!wide) return;
    while (performance.now() < until) {
      const h = this.half; if (h) {
        const rows = h.fine ? 2 * N + 2 : G, c = h.fine ? this.closer(h.k) : undefined; do { if (c) this.fine(c, h.tx, h.tz, h.row++); else this.row(h, h.row++); } while (h.row < rows && performance.now() < until);
        if (h.row < rows) return; this.half = undefined; if (!c) { if (this.wild.size > 6000) this.wild.clear(); this.wild.set(h.k, h); } if (this.grounds.size < 2000) this.survey(h.tx, h.tz); continue;
      }
      const k = this.ahead.pop(); if (k === undefined) { const now = performance.now(); if (now - this.asked < 3000) return; this.asked = now; this.look(at()); if (!this.ahead.length) return; continue; }
      const tx = Math.floor(k / 100_000) - 50_000, tz = (k % 100_000) - 50_000, x = tx * TILE, z = tz * TILE; if (this.wild.has(k) || this.close.has(k) || DEEPS.on && inDeeps(x + TILE / 2, z + TILE / 2) || BEYOND.on && beyond(x + TILE / 2, z + TILE / 2)) continue;
      const fine = !this.terrain.plain(x, z, TILE), n = fine ? 0 : G * G; this.half = { k, tx, tz, y: new Float32Array(n), wet: new Float32Array(n), road: new Uint8Array(n), row: 0, fine };
    }
  }
  private look(at: Vec3[]): void {
    const mid = new Set<number>(), out = new Set<number>(); for (const p of at) mid.add(keyAt(p[0], p[2]));
    for (let r = 0; r <= 6; r++) for (const m of mid) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b += Math.abs(a) === r ? 1 : 2 * r || 1) { const k = m + a * 100_000 + b; if (!this.wild.has(k) && !this.close.has(k)) out.add(k); }
    this.ahead = [...out].slice(0, 5000).reverse();
  }
  private closer(k: number): Float64Array { let c = this.close.get(k); if (!c) { if (this.close.size > 800) this.close.clear(); this.close.set(k, (c = new Float64Array((N + 2) * (N + 2) + N * N).fill(NaN))); } return c; }
  private fine(c: Float64Array, tx: number, tz: number, j: number): void {
    const wide = this.terrain.wide!, M = N + 2; if (j < M) for (let i = 0; i < M; i++) c[j * M + i] = wide.height(tx * TILE + (i - 0.5) * STEP, tz * TILE + (j - 0.5) * STEP);
    else for (let i = 0, b = j - M; i < N; i++) c[M * M + b * N + i] = wide.water(tx * TILE + (i + 0.5) * STEP, tz * TILE + (b + 0.5) * STEP);
  }
  /** Nature is asked once for every metre. */
  private row(t: { tx: number; tz: number; y: Float32Array; wet: Float32Array; road: Uint8Array }, j: number): void {
    const wide = this.terrain.wide!, G = TILE + 3, z = t.tz * TILE + j - 1; for (let i = 0; i < G; i++) { const x = t.tx * TILE + i - 1, o = j * G + i; t.y[o] = wide.height(x, z); t.wet[o] = wide.water(x, z); if (wide.road(x, z)) t.road[o] = 1; }
  }
  /** The walls of a building somebody thought up, storey by storey. */
  private housed(st: Structure): void {
    const { walls } = standing(st), up = uprightOf(st), h = st.plan!, at = (x: number, z: number): [number, number] => { const [a, b] = turn(x, z, st.yaw); return [st.pos[0] + a, st.pos[2] + b]; }; this.homes.set(st, { up });
    for (const q of walls) {
      if (q.mat === 'posts') continue; const [ax, az] = at(q.ax, q.az), [bx, bz] = at(q.bx, q.bz), top = h.rooms[q.room]!, inner = q.other >= 0 && enclosed(h.rooms[q.other]!) && enclosed(top);
      const wall: Wall = { ax, az, bx, bz, st, side: -1, len: q.len, mark: 0, storey: q.storey, y0: st.pos[1] + q.y0 - (q.storey ? 0 : 3), y1: st.pos[1] + q.y1 + (q.storey === topOf(top) - 1 && top.roof !== 'none' && top.roof !== 'flat' ? 1 : 0), ...(q.mat === 'fence' ? { low: true } : {}), open: q.holes.map((o) => {
        const m = (o.a + o.b) / 2 / q.len, x = q.ax + (q.bx - q.ax) * m, z = q.az + (q.bz - q.az) * m, door = o.kind === 'window' || q.storey || inner ? undefined : st.doors.find((d) => d.at && Math.hypot(d.at[0] - x, d.at[1] - z) < 0.3); return { from: o.a, to: o.b, ...(o.kind === 'window' ? { window: true } : door && !door.bare ? { door } : { free: true as const }) };
      }) };
      this.lay(wall);
    }
  }
  private lay(wall: Wall): void {
    const n = Math.ceil(wall.len / 2) + 1, keys = new Set<number>(); for (let i = 0; i <= n; i++) keys.add(keyAt(wall.ax + ((wall.bx - wall.ax) * i) / n, wall.az + ((wall.bz - wall.az) * i) / n));
    for (const k of keys) { const l = this.walls.get(k); if (l) l.push(wall); else this.walls.set(k, [wall]); }
  }
  /** How far the rooms of each building with a plan stand. */
  private homes = new Map<Structure, { up: number[] | undefined }>();
  /** The room of such a building over a point of its plan, first on the ground and then further up. Yards and open porches are out of doors. */
  private chamber(st: Structure, lx: number, lz: number, porch = false): number {
    const h = st.plan!, up = this.homes.get(st)?.up, [mx, mz] = standing(st).mid, stands = (i: number): boolean => (up?.[i] ?? 1) >= 0.5, most = Math.max(...h.rooms.map(topOf));
    for (let k = 0; k < most; k++) { const i = roomAt(h, lx + mx, lz + mz, k); if (i >= 0 && stands(i) && (enclosed(h.rooms[i]!) || porch && h.rooms[i]!.wall === 'posts')) return i; } return -1;
  }
  /** Everything about a building that decides where one can walk. What it is called, how worn it is and whether a door stands open does not. */
  private signOf(st: Structure): string { const { name: _n, wear: _w, labour: _l, foul: _f, foulT: _t, doors, plan, up: _u, sag: _s, ...rest } = st; return JSON.stringify([rest, ...(plan ? [planKey(plan), (uprightOf(st) ?? []).map((v) => (v >= 0.999 ? 2 : v >= 0.5 ? 1 : 0))] : []), doors.map((d) => [d.side, d.offset, d.width, this.doorPasses(st, d)])]); }
  /** The ground or a building changed here. */
  invalidate(x: number, z: number): void { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) this.bare.delete(keyAt(x + a, z + b)); this.shift(x, z); }
  /** Something that stands in the way was put down or taken away here. */
  private shift(x: number, z: number): void { let any = false; for (let a = -1; a < 2; a += 2) for (let b = -1; b < 2; b += 2) any = this.tiles.delete(keyAt(x + a, z + b)) || any; if (any) this.search.shift(); }
  /** Structures that reach into the tile around a point. */
  private around(x: number, z: number): Structure[] { if (this.count !== this.store.t.structure.size) this.rebuild(); return this.built.get(keyAt(x, z)) ?? NONE; }

  /** Rooms asked for lately. The same beds, tables and doorsteps come up all day long. */
  private memoX = new Float64Array(MEMO).fill(NaN); private memoZ = new Float64Array(MEMO); private memoIn: (Structure | undefined)[] = new Array(MEMO).fill(undefined);
  insideOf(x: number, z: number): Structure | undefined {
    if (this.count !== this.store.t.structure.size) this.rebuild(); const i = (Math.imul(Math.round(x * 64), 73856093) ^ Math.imul(Math.round(z * 64), 19349663)) >>> 0 & (MEMO - 1);
    if (this.memoX[i] === x && this.memoZ[i] === z) return this.memoIn[i];
    const st = this.roomAt(x, z); this.memoX[i] = x; this.memoZ[i] = z; this.memoIn[i] = st; return st;
  }
  private roomAt(x: number, z: number): Structure | undefined {
    for (const st of this.around(x, z)) {
      const dx = x - st.pos[0], dz = z - st.pos[2], r = (st.w + st.d) / 2;
      if (dx > r || dx < -r || dz > r || dz < -r || OUTSIDE.has(st.kind)) continue;
      const [lx, lz] = turn(dx, dz, -st.yaw);
      if (Math.abs(lx) < st.w / 2 && Math.abs(lz) < st.d / 2 && (st.kind !== 'building' || this.chamber(st, lx, lz) >= 0)) return st;
    }
    return undefined;
  }
  /** Under the roof of a building with a plan, be it a room or an open porch. Rooms without a roof and roofs with holes keep nothing off. */
  private covered(x: number, z: number): boolean {
    for (const st of this.around(x, z)) { if (st.kind !== 'building') continue; const [lx, lz] = turn(x - st.pos[0], z - st.pos[2], -st.yaw); if (Math.abs(lx) > st.w / 2 || Math.abs(lz) > st.d / 2) continue; const i = this.chamber(st, lx, lz, true), r = st.plan!.rooms[i], up = this.homes.get(st)?.up; if (r && (up?.[i] ?? 1) >= 0.85 && (st.sag?.[i] ?? 0) < 1.2 && (r.roof !== 'none' || st.plan!.rooms.some((o, j) => (o.low ?? 0) >= topOf(r) && (up?.[j] ?? 1) >= 0.5 && Math.abs(o.x - r.x) < (o.w + r.w) / 2 - 0.3 && Math.abs(o.z - r.z) < (o.d + r.d) / 2 - 0.3))) return true; }
    return false;
  }
  /** True under a roof that keeps rain off. */
  sheltered(x: number, z: number): boolean { if (this.homes.size && this.covered(x, z)) return true; const st = this.insideOf(x, z); if (st?.kind === 'building') return this.terrain.roof(x, z) !== undefined; return !!st && st.roof !== 'none' || st?.kind === 'archive' || st?.kind === 'ruin_tower' || this.terrain.roof(x, z) !== undefined; }

  /** The narrow way at the shore side is only passable while the water is low. */
  private doorPasses(st: Structure, d: Structure['doors'][number]): boolean {
    if (d.locked) return false;
    return !(st.kind === 'archive' && d.width < 1 && this.tide > -0.35);
  }

  private revision(tx: number, tz: number): number {
    // Slopes at the rim read a little of the neighbouring ground.
    let n = 0; const { revs } = this.terrain;
    if (revs.size) for (const [a, b] of [[-2, -2], [TILE + 2, -2], [-2, TILE + 2], [TILE + 2, TILE + 2]] as const) n += revs.get(Math.floor((tx * TILE + a) / 64) + ',' + Math.floor((tz * TILE + b) / 64)) ?? 1;
    return n;
  }
  private survey(tx: number, tz: number): Ground {
    const k = keyOf(tx, tz), rev = this.revision(tx, tz), old = this.grounds.get(k);
    if (old && old.rev === rev) return old;
    // In an endless land only the squares that somebody needed lately are kept.
    const { wide } = this.terrain; if (wide && this.grounds.size > 2400) for (const x of this.grounds.keys()) { if (this.grounds.size < 1800) break; this.grounds.delete(x); this.tiles.delete(x); this.bare.delete(x); }
    const M = N + 2, high = new Float32Array(M * M), foot = new Uint8Array(N * N), low = DEEPS.on && inDeeps((tx + 0.5) * TILE, (tz + 0.5) * TILE), dead = !low && BEYOND.on && beyond((tx + 0.5) * TILE, (tz + 0.5) * TILE);
    const g = { foot, high, rev };
    if (wide && !low && !dead && this.terrain.plain(tx * TILE, tz * TILE, TILE)) {
      // Nature is asked once for every metre, and the half metres lie between. Plots, paths and diggings are laid over it.
      const G = TILE + 3, was = this.wild.get(k), { y, wet, road } = was ?? { y: new Float32Array(G * G), wet: new Float32Array(G * G), road: new Uint8Array(G * G) }; if (!was) { if (this.wild.size > 6000) this.wild.clear(); this.wild.set(k, { y, wet, road }); }
      if (!was) for (let j = 0; j < G; j++) this.row({ tx, tz, y, wet, road }, j);
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const u = (i - 0.5) * STEP + 1, v = (j - 0.5) * STEP + 1, a = Math.floor(u), b = Math.floor(v), o = b * G + a, p = u - a, q = v - b; high[j * M + i] = (y[o]! * (1 - p) + y[o + 1]! * p) * (1 - q) + (y[o + G]! * (1 - p) + y[o + G + 1]! * p) * q; high[j * M + i] = this.terrain.shaped(tx * TILE + (i - 0.5) * STEP, tz * TILE + (j - 0.5) * STEP, high[j * M + i]!); }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = (j + 1) * M + i + 1, o = Math.round((j + 0.5) * STEP + 1) * G + Math.round((i + 0.5) * STEP + 1); foot[j * N + i] = high[c]! < WADE + wet[o]! ? WATER : Math.hypot(high[c + 1]! - high[c - 1]!, high[c + M]! - high[c - M]!) / (2 * STEP) > 1.35 ? BLOCK : road[o] || this.terrain.trodden(tx * TILE + (i + 0.5) * STEP, tz * TILE + (j + 0.5) * STEP) ? EASY : LAND; }
      this.grounds.set(k, g); return g;
    }
    const c0 = wide && !low && !dead ? this.closer(k) : undefined; if (c0) for (let j = 0; j < 2 * N + 2; j++) if (c0[j < M ? j * M : M * M + (j - M) * N] !== c0[j < M ? j * M : M * M + (j - M) * N]) this.fine(c0, tx, tz, j);
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const x = tx * TILE + (i - 0.5) * STEP, z = tz * TILE + (j - 0.5) * STEP; high[j * M + i] = c0 ? this.terrain.shaped(x, z, c0[j * M + i]!) : this.terrain.height(x, z); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const c = (j + 1) * M + i + 1, h = high[c]!;
      foot[j * N + i] = low && deepBlocked(tx * TILE + (i + 0.5) * STEP, tz * TILE + (j + 0.5) * STEP) ? BLOCK : h < WADE + (c0 ? c0[M * M + j * N + i]! : wide ? this.terrain.level(tx * TILE + (i + 0.5) * STEP, tz * TILE + (j + 0.5) * STEP) : 0) ? WATER : dead && blocked(tx * TILE + (i + 0.5) * STEP, tz * TILE + (j + 0.5) * STEP) ? BLOCK : Math.hypot(high[c + 1]! - high[c - 1]!, high[c + M]! - high[c - M]!) / (2 * STEP) > 1.35 ? BLOCK : this.terrain.onPath(tx * TILE + (i + 0.5) * STEP, tz * TILE + (j + 0.5) * STEP) ? EASY : LAND;
    }
    this.grounds.set(k, g);
    return g;
  }
  private shell(tx: number, tz: number, k: number): Uint8Array {
    let g = this.bare.get(k); if (g) return g; g = this.survey(tx, tz).foot.slice();
    const mark = (x: number, z: number): void => { const i = Math.floor((x - tx * TILE) / STEP), j = Math.floor((z - tz * TILE) / STEP); if (i >= 0 && j >= 0 && i < N && j < N) g![j * N + i] = BLOCK; };
    for (const w of this.walls.get(k) ?? []) if (!w.storey) for (let s = 0; s <= w.len; s += 0.2) {
      if (w.open.some((o) => (o.free || o.door && this.doorPasses(w.st, o.door)) && s > o.from + 0.12 && s < o.to - 0.12)) continue;
      mark(w.ax + ((w.bx - w.ax) * s) / w.len, w.az + ((w.bz - w.az) * s) / w.len);
    }
    // A slanted doorway must not close up between coarse cells, so its middle is cleared again.
    const { foot } = this.survey(tx, tz);
    const clear = (x: number, z: number): void => { const i = Math.floor((x - tx * TILE) / STEP), j = Math.floor((z - tz * TILE) / STEP); if (i >= 0 && j >= 0 && i < N && j < N) g![j * N + i] = foot[j * N + i]!; };
    for (const w of this.walls.get(k) ?? []) if (w.storey === 0) for (const o of w.open) if (o.free || o.door && this.doorPasses(w.st, o.door)) { const ux = (w.bx - w.ax) / w.len, uz = (w.bz - w.az) / w.len, m = (o.from + o.to) / 2, most = Math.min(0.2, (o.to - o.from) / 2 - 0.25); for (let a = -0.7; a <= 0.71; a += 0.1) for (const b of [-most, 0, most]) clear(w.ax + ux * (m + b) - uz * a, w.az + uz * (m + b) + ux * a); }
    for (const st of this.built.get(k) ?? []) if (st.kind === 'building') {
      // Beside a stair in a small tower half a metre decides, so of a large block only the cells count whose middle it covers.
      if (st.plan) for (const r of standing(st).blocks) if (Math.min(r.x1 - r.x0, r.z1 - r.z0) >= 0.75) { const R = Math.hypot(r.x1 - r.x0, r.z1 - r.z0) / 2 + STEP, [mx, mz] = turn((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, st.yaw), X = st.pos[0] + mx, Z = st.pos[2] + mz; for (let i = Math.floor((X - R) / STEP); i <= (X + R) / STEP; i++) for (let j = Math.floor((Z - R) / STEP); j <= (Z + R) / STEP; j++) { const x = (i + 0.5) * STEP, z = (j + 0.5) * STEP, [a, b] = turn(x - st.pos[0], z - st.pos[2], -st.yaw); if (a > r.x0 - 0.08 && a < r.x1 + 0.08 && b > r.z0 - 0.08 && b < r.z1 + 0.08) mark(x, z); } } else for (let a = r.x0; ; a = Math.min(r.x1, a + 0.35)) { for (let b = r.z0; ; b = Math.min(r.z1, b + 0.35)) { const [ox, oz] = turn(a, b, st.yaw); mark(st.pos[0] + ox, st.pos[2] + oz); if (b >= r.z1) break; } if (a >= r.x1) break; }
    } else if (GREAT.has(st.kind)) {
      for (const r of solids(st)) for (let a = r.x0; ; a = Math.min(r.x1, a + 0.35)) { for (let b = r.z0; ; b = Math.min(r.z1, b + 0.35)) { const [ox, oz] = turn(a, b, st.yaw); mark(st.pos[0] + ox, st.pos[2] + oz); if (b >= r.z1) break; } if (a >= r.x1) break; }
      if (st.kind === 'bridge' && this.spans(st)) for (let a = -st.w / 2 + 0.2; a <= st.w / 2 - 0.2; a += 0.3) for (let b = -st.d / 2 - 0.6; b <= st.d / 2 + 0.6; b += 0.3) { const [ox, oz] = turn(a, b, st.yaw), i = Math.floor((st.pos[0] + ox - tx * TILE) / STEP), j = Math.floor((st.pos[2] + oz - tz * TILE) / STEP); if (i >= 0 && j >= 0 && i < N && j < N) g[j * N + i] = EASY; }
      // A thick wall has a deep doorway.
      const t = THICK[st.kind]; if (t) for (const d of st.doors) if (this.doorPasses(st, d)) for (let a = -t - 0.4; a <= 0.7; a += 0.2) for (let b = -d.width / 2 + 0.3; b <= d.width / 2 - 0.29; b += 0.2) { const n = (d.side === 0 || d.side === 3 ? -1 : 1) * ((d.side % 2 === 0 ? st.d : st.w) / 2 + a), [ox, oz] = d.side % 2 === 0 ? turn(d.offset + b, n, st.yaw) : turn(n, d.offset + b, st.yaw), i = Math.floor((st.pos[0] + ox - tx * TILE) / STEP), j = Math.floor((st.pos[2] + oz - tz * TILE) / STEP); if (i >= 0 && j >= 0 && i < N && j < N) g[j * N + i] = foot[j * N + i]!; }
    } else if (!BARE.has(st.kind)) for (const d of st.doors) if (this.doorPasses(st, d)) for (let a = -0.7; a <= 0.7; a += 0.1) for (const b of [-0.2, 0, 0.2]) {
      const n = (d.side === 0 || d.side === 3 ? -1 : 1) * (d.side % 2 === 0 ? st.d : st.w) / 2 + a, [ox, oz] = d.side % 2 === 0 ? turn(d.offset + b, n, st.yaw) : turn(n, d.offset + b, st.yaw), i = Math.floor((st.pos[0] + ox - tx * TILE) / STEP), j = Math.floor((st.pos[2] + oz - tz * TILE) / STEP);
      if (i >= 0 && j >= 0 && i < N && j < N) g[j * N + i] = foot[j * N + i]!;
    }
    for (const st of this.built.get(k) ?? []) if (SOLID.has(st.kind)) for (let a = -st.w / 2; a <= st.w / 2 + 0.01; a += 0.4) for (let b = -st.d / 2; b <= st.d / 2 + 0.01; b += 0.4) { const [ox, oz] = turn(a, b, st.yaw); mark(st.pos[0] + ox, st.pos[2] + oz); }
    this.bare.set(k, g); return g;
  }
  private tile(tx: number, tz: number): Uint8Array {
    const k = keyOf(tx, tz);
    let g = this.tiles.get(k);
    if (g) return g; if (this.due && this.fresh++ >= 2 && performance.now() > this.due) { this.lacking = [tx, tz]; throw LATER; }
    if (this.count !== this.store.t.structure.size) this.rebuild();
    g = this.shell(tx, tz, k).slice();
    const mark = (x: number, z: number, as = BLOCK): void => {
      const i = Math.floor((x - tx * TILE) / STEP), j = Math.floor((z - tz * TILE) / STEP);
      if (i >= 0 && j >= 0 && i < N && j < N && (as === BLOCK || g![j * N + i]! % 2 === 1)) g![j * N + i] = as;
    };
    const cx = (tx + 0.5) * TILE, cz = (tz + 0.5) * TILE;
    for (const { t } of this.store.near.bulky.values()) {
      if (Math.abs(t.pos[0] - cx) > TILE || Math.abs(t.pos[2] - cz) > TILE || t.gone || t.held || t.inside || (!t.fixed && t.mass < 12) || t.model === 'relief' && t.id.startsWith('dp_')) continue; // a handle, a lever or the mark of a stair is no body in the way
      const e = extents(t.shape);
      if (e[1] < 0.3 && !t.fixed) continue;
      if (t.pos[1] - e[1] / 2 > this.terrain.height(t.pos[0], t.pos[2]) + 1.6) continue;
      // The board of a swing hangs free between its posts.
      if (t.model === 'swing') { for (const s of [-1, 1]) { const [ox, oz] = turn((s * e[0]) / 2, 0, yawOf(t.quat)); mark(t.pos[0] + ox, t.pos[2] + oz); } continue; }
      // Bodies brush along edges, so a hand's breadth all round stays free.
      const yaw = yawOf(t.quat), hx = Math.max(0.05, e[0] / 2 - 0.1), hz = Math.max(0.05, e[2] / 2 - 0.1);
      for (let a = -hx; a <= hx + 0.01; a += Math.min(0.25, hx)) for (let b = -hz; b <= hz + 0.01; b += Math.min(0.25, hz)) { const [ox, oz] = turn(a, b, yaw); mark(t.pos[0] + ox, t.pos[2] + oz, t.fixed || e[1] > 1.5 && t.mass > 60 ? BLOCK : CRAMP); }
    }
    this.tiles.set(k, g);
    return g;
  }
  footing(x: number, z: number): number {
    const i = Math.floor(x / STEP), j = Math.floor(z / STEP);
    return this.tile(i >> 6, j >> 6)[(j & 63) * N + (i & 63)]!;
  }
  /** Ground height of the surveyed half-metre cell. Close enough for lines of sight. */
  private high(x: number, z: number): number {
    const i = Math.floor(x / STEP), j = Math.floor(z / STEP), k = keyOf(i >> 6, j >> 6);
    return (this.grounds.get(k) ?? this.survey(i >> 6, j >> 6)).high[((j & 63) + 1) * (N + 2) + (i & 63) + 1]!;
  }
  /** Floors and decks lie a little above the levelled ground. */
  ground(x: number, z: number, /** Where the body is that asks, so that it stays on its own floor. */ y?: number): number {
    if (y !== undefined && this.levels.any) { const h = this.levels.height(x, z, y + 0.65); if (h !== undefined) return Math.max(h, this.ground(x, z)); }
    if (this.insideOf(x, z)) return this.terrain.height(x, z) + 0.06;
    for (const st of this.around(x, z)) if (st.kind === 'pier' || st.kind === 'bridge' && this.spans(st)) { const [lx, lz] = turn(x - st.pos[0], z - st.pos[2], -st.yaw); if (Math.abs(lx) < st.w / 2 && Math.abs(lz) < st.d / 2) return st.pos[1]; }
    return this.terrain.height(x, z);
  }

  /** A finished bridge that is not drawn up. */
  private spans(st: Structure): boolean { return (st.built ?? 1) >= 1 && (st.way ?? 1) > 0.5 && (st.breach ?? 0) < 0.5; }
  /** Dry feet over water or a ditch. */
  bridged(x: number, z: number): boolean { for (const st of this.around(x, z)) if (st.kind === 'bridge' && this.spans(st)) { const [lx, lz] = turn(x - st.pos[0], z - st.pos[2], -st.yaw); if (Math.abs(lx) < st.w / 2 && Math.abs(lz) < st.d / 2) return true; } return false; }
  /** Whether two bodies are on different floors, so that no hand reaches from one to the other. */
  apart(a: Vec3, b: Vec3): boolean { return this.levels.any && Math.abs(a[1] - b[1]) > 2.1; }
  /** How high the walls and the roof over a point reach. Far below everything under open sky. */
  top(x: number, z: number): number {
    let h = -99; for (const st of this.around(x, z)) { if (st.kind === 'pier') continue; const [lx, lz] = turn(x - st.pos[0], z - st.pos[2], -st.yaw); if (st.kind === 'building') { for (const r of st.plan ? standing(st).roofs : []) if (Math.abs(lx - r.x) < r.w / 2 + 0.6 && Math.abs(lz - r.z) < r.d / 2 + 0.6) h = Math.max(h, st.pos[1] + r.y + r.rise); continue; } if (Math.abs(lx) < st.w / 2 + 0.6 && Math.abs(lz) < st.d / 2 + 0.6) h = Math.max(h, st.pos[1] + st.h + (st.roof === 'none' ? 0 : 1)); }
    return h;
  }

  /** Nearest place a body can stand, searching outward. */
  stand(x: number, z: number, max = 6, /** For somebody on an upper floor. The place then carries its height as a third number. */ y?: number): [number, number] | undefined {
    if (y !== undefined && this.levels.any) { const up = this.levels.rest([x, y, z]); if (up) return up as unknown as [number, number]; }
    // On the same side of every wall first. Beyond a wall only where a door still lets people out again.
    const room = this.insideOf(x, z); let other: [number, number] | undefined;
    for (let r = 0; r <= max; r += 0.5) for (let a = 0; a < Math.max(1, r * 12); a++) {
      const t = (a / Math.max(1, r * 12)) * Math.PI * 2, px = x + Math.cos(t) * r, pz = z + Math.sin(t) * r, f = this.footing(px, pz);
      if (f !== LAND && f !== EASY) continue;
      const st = this.insideOf(px, pz); if (st === room) return [px, pz];
      if (!other && (!st || !st.doors.length || st.doors.some((d) => this.doorPasses(st, d)))) other = [px, pz];
    }
    return other;
  }

  /** Land route. Ordinary planning never enters deep water. Ends within "near" of the goal and on the same side of its walls. Beside a bed or a table that is wider than that, it ends at the closest side one can stand at. Whoever is patient may be asked to come again after a moment, and whoever only looks close by goes no long way round for a place that is near. */
  route(from: Vec3, to: { x: number; z: number; y?: number }, near = 0.9, how?: 'patient' | 'close'): Way | undefined {
    if (how !== 'patient' || !this.terrain.wide || this.search.haste > 1.3) return this.path(from, to, near, how === 'close');
    // While the page shows every step, whoever can wait a moment does not hold up the rest for land that nobody has looked at yet.
    this.due = performance.now() + 10; this.fresh = 0;
    try { return this.path(from, to, near, false); } catch (e) { if (e !== LATER) throw e; this.wish(from, to); this.far.busy = true; return undefined; } finally { this.due = 0; }
  }
  /** Until when a way that can wait may still have new land looked at for it, and how many squares that were. */
  private due = 0; private fresh = 0; private lacking: [number, number] = [0, 0];
  /** What lies between two places is looked at next, from the first one on, and before that whatever lies round the square that was missing. */
  private wish(from: Vec3, to: { x: number; z: number }): void {
    const cell = (v: number): number => Math.floor(v / TILE), a = cell(from[0]), b = cell(from[2]), c = cell(to.x), d = cell(to.z), out: [number, number][] = [];
    for (let i = Math.min(a, c) - 1; i <= Math.max(a, c) + 1; i++) for (let j = Math.min(b, d) - 1; j <= Math.max(b, d) + 1; j++) { const k = keyOf(i, j); if (!this.grounds.has(k)) out.push([k, Math.hypot(i - a, j - b)]); }
    out.sort((p, q) => q[1] - p[1]); for (const [k] of out.slice(-400)) this.ahead.push(k);
    const [u, v] = this.lacking; for (let r = 3; r >= 0; r--) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r && !this.grounds.has(keyOf(u + i, v + j))) this.ahead.push(keyOf(u + i, v + j));
  }
  private path(from: Vec3, to: { x: number; z: number; y?: number }, near: number, close: boolean): Way | undefined {
    this.far.busy = false;
    // No walk leads into the rooms under the ground or into the lands of the dead, nor out of them, and a search for one would flood the whole country.
    if (DEEPS.on && slotOf(from[0], from[2]) !== slotOf(to.x, to.z) || BEYOND.on && beyond(from[0], from[2]) !== beyond(to.x, to.z)) return undefined;
    if (this.levels.any) { const way = this.levels.way(from, to, near); if (way !== null) return way; }
    if (this.terrain.wide && Math.hypot(to.x - from[0], to.z - from[2]) > LEG && !(DEEPS.on && inDeeps(from[0], from[2]))) return this.leg(from, to);
    const way = this.flat(from, to, near); if (way || close || !this.terrain.wide || DEEPS.on && inDeeps(from[0], from[2]) || Math.hypot(to.x - from[0], to.z - from[2]) < 12 || this.insideOf(from[0], from[2]) || this.insideOf(to.x, to.z) || this.footing(to.x, to.z) % CRAMP === BLOCK) return way;
    // Beyond a rock face the way there may lead a long way round.
    return this.leg(from, to);
  }
  /** The first stretch of a long journey. Whoever has walked it looks for the next one from there. */
  private leg(from: Vec3, to: { x: number; z: number }): Way | undefined {
    // A way that somebody else found may begin across a rock face, and a step that looks good from afar may be none. So whoever gets nowhere looks again from their own feet, unless that is where the answer just came from, or the looking would never end.
    for (let n = 0; n < 6; n++) {
      const { due } = this; this.due = 0; const ways = this.far.way(from[0], from[2], to.x, to.z, LEG, n > 0); this.due = due;
      for (const at of ways) { const s = this.stand(at[0], at[1], 6), way = s && this.flat(from, { x: s[0], z: s[1] }, 1.5); if (way?.length) return way; }
      if (this.far.busy || (n > 0 || !this.far.known) && !(this.far.first && this.far.bar(...this.far.first))) return undefined;
    }
    return undefined;
  }
  private flat(from: Vec3, to: { x: number; z: number }, near: number): Way | undefined {
    const solid = this.footing(to.x, to.z) % CRAMP === BLOCK;
    for (let r = near; ; r += 0.2) {
      const way = this.way(from, to, r); if (way) return way; if (solid && r < 2.2) continue;
      // The next floor may be a gap of its own, so a few are tried.
      for (const gaps: [number, number][] = []; gaps.length < 4;) { const out = this.nook(from, gaps), rest = out && this.way([out[0], from[1], out[1]], to, near); if (rest) return [out!, ...rest]; if (!out) break; gaps.push(out); }
      const past = this.latch(from, to, near) ?? this.pit(from, to, near); if (!past) return undefined; if (past.length > 2) return past; const on = this.way([past[1]![0], from[1], past[1]![1]], to, near); return on && [...past, ...on];
    }
  }
  /** A lock keeps people out. From within the latch gives, so nobody is walled in behind a turned key. */
  private latch(from: Vec3, to: { x: number; z: number }, near: number): [number, number][] | undefined {
    const st = this.insideOf(from[0], from[2]); if (!st?.keyed || !st.doors.length || st.doors.some((d) => this.doorPasses(st, d)) || this.insideOf(to.x, to.z) === st) return undefined;
    if (st.kind === 'building') { for (const d of st.doors) { const a = doorSpot(st, d, -0.6), b = doorSpot(st, d, 1), up = this.way(from, { x: a[0], z: a[1] }, 0.6), on = up && this.way([b[0], from[1], b[1]], to, near); if (on) return [...up!, a, b, ...(on.length ? on : [b])]; } return undefined; }
    const d = st.doors[0]!, at = (out: number): [number, number] => { const n = (d.side === 0 || d.side === 3 ? -1 : 1) * ((d.side % 2 === 0 ? st.d : st.w) / 2 + out), [ox, oz] = d.side % 2 === 0 ? turn(d.offset, n, st.yaw) : turn(n, d.offset, st.yaw); return [st.pos[0] + ox, st.pos[2] + oz]; };
    return [at(-0.6), at(1)];
  }
  /** Out of a ditch, a quarry or any other hollow with steep sides people climb, wherever the bank is lowest in effort. Only out of a small pocket of bare earth, never over a wall, into a house or out of the water. */
  private pit(from: Vec3, to: { x: number; z: number }, near: number): [number, number][] | undefined {
    if (this.insideOf(from[0], from[2])) return undefined; const cell = (v: number): number => Math.floor(v / STEP), mid = (i: number): number => (i + 0.5) * STEP, foot = (i: number, j: number): number => this.footing(mid(i), mid(j)), SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
    const bank = (i: number, j: number): boolean => Math.hypot(this.high(mid(i + 1), mid(j)) - this.high(mid(i - 1), mid(j)), this.high(mid(i), mid(j + 1)) - this.high(mid(i), mid(j - 1))) / (2 * STEP) > 1.35 && !this.insideOf(mid(i), mid(j));
    const start: [number, number] = [cell(from[0]), cell(from[2])], floor: [number, number][] = [start], seen = new Set([start.join()]); let rim: [number, number, number, number][] = [];
    for (let n = 0; n < floor.length; n++) { if (n > 2600) return undefined; const [i, j] = floor[n]!; if (foot(i, j) === WATER) return undefined; for (const [a, b] of SIDES) { const x = i + a, z = j + b, k = x + ',' + z; if (seen.has(k)) continue; if (foot(x, z) % CRAMP !== BLOCK) { seen.add(k); floor.push([x, z]); } else if (bank(x, z)) { seen.add(k); rim.push([x, z, i, j]); } } }
    let tries = 0; const tried: [number, number][] = [];
    for (let r = 0; r < 12 && rim.length; r++) { const next: typeof rim = []; for (const [i, j, x0, z0] of rim) for (const [a, b] of SIDES) {
      const x = i + a, z = j + b, k = x + ',' + z, f = foot(x, z); if (seen.has(k)) continue; seen.add(k); if (f === BLOCK) { if (bank(x, z)) next.push([x, z, x0, z0]); continue; }
      if (f !== LAND && f !== EASY || Math.abs(this.high(mid(x), mid(z)) - this.high(mid(x0), mid(z0))) > 3.4 || tried.some(([p, q]) => Math.hypot(p - x, q - z) < 14)) continue;
      tried.push([x, z]); if (++tries > 6) return undefined; const on = this.way([mid(x), from[1], mid(z)], to, near), up = on && this.way(from, { x: mid(x0), z: mid(z0) }, 0.6); if (up) return [...up, [mid(x0), mid(z0)], [mid(x), mid(z)], ...on!, [on!.at(-1)?.[0] ?? mid(x), on!.at(-1)?.[1] ?? mid(z)]];
    } rim = next; }
    return undefined;
  }
  /** Somebody who rose into a gap between a bed and the wall climbs over to the open floor of the same room. */
  private nook(from: Vec3, tried: readonly [number, number][] = []): [number, number] | undefined {
    const cell = (v: number): number => Math.floor(v / STEP), open = (i: number, j: number): boolean => this.footing((i + 0.5) * STEP, (j + 0.5) * STEP) % CRAMP !== BLOCK;
    // From the bed itself the gap beside it comes first, and that is the gap to leave.
    const up = open(cell(from[0]), cell(from[2])) ? undefined : this.stand(from[0], from[2], 3), start: [number, number] = [cell(up?.[0] ?? from[0]), cell(up?.[1] ?? from[2])], due = [start, ...tried.map(([x, z]): [number, number] => [cell(x), cell(z)])], seen = new Set(due.map((c) => c.join())); let n = 0;
    while (due.length) { const [i, j] = due.pop()!; if (++n > 80 * (tried.length + 1)) return undefined; for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]] as [number, number][]) { const k = a + ',' + b; if (!seen.has(k) && open(a, b)) { seen.add(k); due.push([a, b]); } } }
    const room = this.insideOf(from[0], from[2]);
    for (let r = STEP; r <= 3.2; r += STEP / 2) for (let a = 0, m = Math.ceil(r * 14); a < m; a++) {
      const x = from[0] + Math.cos((a / m) * Math.PI * 2) * r, z = from[2] + Math.sin((a / m) * Math.PI * 2) * r, f = this.footing(x, z);
      if ((f === LAND || f === EASY) && !seen.has(cell(x) + ',' + cell(z)) && this.insideOf(x, z) === room) return [x, z];
    }
    return undefined;
  }
  private way(from: Vec3, to: { x: number; z: number }, near: number): [number, number][] | undefined {
    // Somebody rising from a bed or a bench starts beside it.
    const first = this.footing(from[0], from[2]);
    if (first % CRAMP === BLOCK) { const s = this.stand(from[0], from[2], 3); if (!s) return undefined; const rest = this.way([s[0], from[1], s[1]], to, near); return rest && [s, ...rest]; }
    const sx = Math.floor(from[0] / STEP), sz = Math.floor(from[2] / STEP), goal = Math.max(near / STEP, 1), room = this.insideOf(to.x, to.z);
    const there = (x: number, z: number): boolean => this.insideOf((x + 0.5) * STEP, (z + 0.5) * STEP) === room;
    if (Math.hypot(sx + 0.5 - to.x / STEP, sz + 0.5 - to.z / STEP) <= goal && there(sx, sz)) return [];
    const cells = this.search.run((i, j) => this.tile(i, j), sx, sz, to.x / STEP, to.z / STEP, goal, there);
    if (!cells) return undefined;
    const out: [number, number][] = [];
    const at = (i: number): [number, number] => (i === 0 ? [from[0], from[2]] : [(cells[i * 2]! + 0.5) * STEP, (cells[i * 2 + 1]! + 0.5) * STEP]);
    const last = cells.length / 2 - 1;
    for (let i = 0; i < last;) { let j = Math.min(last, i + 40); const a = at(i); while (j > i + 1 && !this.clearWalk(a, at(j))) j -= j - i > 12 ? 4 : 1; if (j <= i) j = i + 1; out.push(at(j)); i = j; }
    return out;
  }
  /** Whether a straight line stays on footing no worse than its ends, so that people keep to a path they are on. */
  private clearWalk(a: [number, number], b: [number, number]): boolean {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25), path = this.footing(a[0], a[1]) === EASY && this.footing(b[0], b[1]) === EASY;
    for (let i = 1; i < n; i++) { const f = this.footing(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n); if (f !== EASY && (f !== LAND || path)) return false; }
    return true;
  }
  /** The next straight stretch of the shortest swim to a bank one can climb, round rocks, piers and fences. */
  bank(from: Vec3): [number, number] | undefined {
    const cell = (v: number): number => Math.floor(v / STEP), mid = (i: number): number => (i + 0.5) * STEP, due: [number, number, number][] = [[cell(from[0]), cell(from[2]), -1]], key = (i: number, j: number): number => (i + 1e6) * 2e6 + j + 1e6, seen = new Set([key(due[0]![0], due[0]![1])]);
    for (let n = 0; n < due.length && n < 260_000; n++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const x = due[n]![0] + a, z = due[n]![1] + b, k = key(x, z); if (seen.has(k)) continue; seen.add(k); const f = this.footing(mid(x), mid(z)); if (f % CRAMP === BLOCK) continue; due.push([x, z, n]); if (f === WATER || this.depth(mid(x), mid(z)) > 0.3 || Math.hypot(mid(x) - from[0], mid(z) - from[2]) < 0.8) continue;
      for (let i = due.length - 1; i > 0; i = due[i]![2]) { const to: [number, number] = [mid(due[i]![0]), mid(due[i]![1])], l = Math.hypot(to[0] - from[0], to[1] - from[2]); if (l > 0.6 && this.straight(from, [(to[0] - from[0]) / l, (to[1] - from[2]) / l], l, true).stopped !== 'blocked') return to; }
      return [mid(x), mid(z)];
    }
    return undefined;
  }
  /** Straight travel by bearing until something solid or the distance ends. Water is allowed only when swimming. */
  straight(from: Vec3, dir: [number, number], distance: number, swim: boolean): { x: number; z: number; stopped: 'done' | 'blocked' | 'shore' | 'water' } {
    let x = from[0], z = from[2]; const start = this.footing(x, z);
    for (let s = STEP; s <= distance; s += STEP) {
      const nx = from[0] + dir[0] * s, nz = from[2] + dir[1] * s, f = this.footing(nx, nz);
      if (f % CRAMP === BLOCK) return { x, z, stopped: 'blocked' };
      if (f === WATER && !swim) return { x, z, stopped: 'water' };
      if (swim && start === WATER && f !== WATER) return { x: nx, z: nz, stopped: 'shore' };
      x = nx; z = nz;
    }
    return { x: from[0] + dir[0] * distance, z: from[2] + dir[1] * distance, stopped: 'done' };
  }

  private crossings(a: Vec3, b: Vec3): { through: 'door' | 'window' | 'wall' | 'closed'; st: Structure; t: number }[] {
    const out: { through: 'door' | 'window' | 'wall' | 'closed'; st: Structure; t: number }[] = [];
    const mark = ++this.mark;
    const n = Math.max(1, Math.ceil(dist2(a, b) / 12));
    for (let i = 0; i <= n; i++) for (const w of this.walls.get(keyAt(a[0] + ((b[0] - a[0]) * i) / n, a[2] + ((b[2] - a[2]) * i) / n)) ?? []) {
      if (w.mark === mark) continue;
      w.mark = mark;
      if (LOW.has(w.st.kind) || w.low) continue;
      const rx = b[0] - a[0], rz = b[2] - a[2], sx = w.bx - w.ax, sz = w.bz - w.az, den = rx * sz - rz * sx;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((w.ax - a[0]) * sz - (w.az - a[2]) * sx) / den, u = ((w.ax - a[0]) * rz - (w.az - a[2]) * rx) / den;
      if (t <= 0 || t >= 1 || u < 0 || u > 1) continue; if (w.y1 !== undefined) { const y = a[1] + 1.55 + (b[1] + 1.1 - a[1] - 1.55) * t; if (y < w.y0! || y > w.y1) continue; }
      const s = u * w.len;
      const o = w.open.find((q) => s >= q.from && s <= q.to);
      out.push({ st: w.st, t, through: !o ? 'wall' : o.window ? 'window' : o.free || o.door!.open ? 'door' : 'closed' });
    }
    return out;
  }
  sees(a: Vec3, b: Vec3, range: number): boolean {
    const d = dist2(a, b);
    if (d > range) return false; if (DEEPS.on && inDeeps(a[0], a[2])) return deepSees(a[0], a[2], b[0], b[2]);
    if (this.levels.any) { if (d < 1.5 && this.apart(a, b)) return false; return this.over(a, b, d); }
    if (d < 1.5) return !this.crossings(a, b).some((c) => c.through === 'wall');
    if (this.crossings(a, b).some((c) => c.through === 'wall' || c.through === 'closed' || (c.through === 'window' && d > 30))) return false;
    return this.open(a, b, d);
  }
  /** Where people stand on walls and towers, a line of sight may pass above a roof. */
  private over(a: Vec3, b: Vec3, d: number): boolean {
    const ya = a[1] + 1.55, yb = b[1] + 1.1, from = this.insideOf(a[0], a[2]), to = this.insideOf(b[0], b[2]);
    if (from && from === to && this.apart(a, b) && from.kind !== 'keep') return false;
    for (const c of this.crossings(a, b)) {
      const top = c.st.pos[1] + c.st.h * (1 - (c.st.breach ?? 0)), own = c.st === from ? a[1] + 0.3 < top : c.st === to && c.st.roof !== 'none' ? b[1] + 0.3 < top : false;
      if (c.st.kind !== 'building' && !own && ya + (yb - ya) * c.t > top + (c.st.roof === 'none' ? 0 : 1)) continue;
      if (c.through === 'wall' || c.through === 'closed' || c.through === 'window' && d > 30) return false;
    }
    return d < 1.5 || this.open(a, b, d);
  }
  private open(a: Vec3, b: Vec3, d: number): boolean {
    const n = Math.min(14, Math.ceil(d / 5)), ya = a[1] + 1.55, yb = b[1] + 1.1;
    for (let i = 1; i < n; i++) if (this.high(a[0] + ((b[0] - a[0]) * i) / n, a[2] + ((b[2] - a[2]) * i) / n) > ya + ((yb - ya) * i) / n + 0.1) return false;
    return true;
  }
  /** Loudness left at the listener, 0 when inaudible. reach is the distance at which it fades in open air. */
  hears(source: Vec3, listener: Vec3, reach: number): number {
    const d = dist2(source, listener);
    if (d >= reach) return 0; if (DEEPS.on && inDeeps(source[0], source[2]) !== inDeeps(listener[0], listener[2])) return 0;
    let r = reach; if (DEEPS.on && inDeeps(source[0], source[2])) { if (slotOf(source[0], source[2]) !== slotOf(listener[0], listener[2])) return 0; if (!deepSees(source[0], source[2], listener[0], listener[2])) r *= 0.6; }
    for (const c of this.crossings(source, listener)) r *= c.through === 'wall' || c.through === 'closed' ? 0.55 : 0.85;
    return clamp(1 - d / r, 0, 1);
  }
  facing(from: Vec3, to: Vec3): number { return yawTowards(to[0] - from[0], to[2] - from[2]); }
  /** Whether a brook, a river or a lake with fresh water lies within arm's reach, on endless land. */
  brook(x: number, z: number): boolean { const { wide } = this.terrain; return !!wide && [0, 1, 2, 3, 4, 5, 6, 7].some((i) => { const a = x + Math.cos(i * 0.785) * 1.8, b = z + Math.sin(i * 0.785) * 1.8, y = wide.water(a, b); return y > 0.02 && this.terrain.height(a, b) < y - 0.05; }); }
  islandOf(x: number, z: number): Id | undefined { return this.terrain.landAt(x, z)?.id; }
}
const NONE: Structure[] = [];
/** A plan is never altered in place, so a number stands for all of it. */
const planKeys = new WeakMap<House, number>(); let planNo = 0;
const planKey = (h: House): number => { let k = planKeys.get(h); if (k === undefined) planKeys.set(h, (k = ++planNo)); return k; };

/** The two sides that a corner lies between, as bits. */
const CORNER = [0, 0, 0, 0, 5, 9, 6, 10];
/** A* over half-metre cells in reused flat arrays. A generation number spares clearing them. */
class Search {
  /** How strongly the goal pulls. Near 1 gives the shortest path, more gives a good one sooner. */
  haste = 1.12;
  private cost = new Float32Array(0); private came = new Int8Array(0); private stamp = new Uint32Array(0); private shut = new Uint32Array(0); private gen = 0;
  private keys = new Float32Array(4096); private cells = new Int32Array(4096); private size = 0;

  run(tile: (i: number, j: number) => Uint8Array, sx: number, sz: number, gx: number, gz: number, goal: number, there: (x: number, z: number) => boolean): Int32Array | undefined {
    // Most ways stay near the straight line. Only a long way round a bay needs the wide search.
    for (const rim of [64, 320]) {
      const x0 = Math.floor(Math.min(sx, gx) - rim), z0 = Math.floor(Math.min(sz, gz) - rim), W = Math.ceil(Math.abs(sx - gx)) + 2 * rim + 2, H = Math.ceil(Math.abs(sz - gz)) + 2 * rim + 2;
      if (W * H > 6e6) return undefined;
      const r = this.find(tile, x0, z0, W, H, sx, sz, gx, gz, goal, there);
      if (r !== 'edge') return r;
    }
    return undefined;
  }

  private find(tile: (i: number, j: number) => Uint8Array, x0: number, z0: number, W: number, H: number, sx: number, sz: number, gx: number, gz: number, goal: number, there: (x: number, z: number) => boolean): Int32Array | undefined | 'edge' {
    if (this.cost.length < W * H) { this.cost = new Float32Array(W * H); this.came = new Int8Array(W * H); this.stamp = new Uint32Array(W * H); this.shut = new Uint32Array(W * H); this.gen = 0; }
    const { cost, came, stamp, shut } = this, i0 = x0 >> 6, j0 = z0 >> 6, TW = ((x0 + W) >> 6) - i0 + 1, tiles: (Uint8Array | undefined)[] = new Array(TW * (((z0 + H) >> 6) - j0 + 1));
    const foot = (x: number, z: number): number => { const k = ((z >> 6) - j0) * TW + (x >> 6) - i0; return (tiles[k] ??= tile(x >> 6, z >> 6))[(z & 63) * N + (x & 63)]!; };
    // A shut room is found out from the inside, before the whole island is searched for a way in.
    if (this.shutIn(foot, x0, z0, W, H, sx, sz, gx, gz, goal, there)) return undefined;
    const gen = ++this.gen;
    const guess = (x: number, z: number): number => { const a = Math.abs(x + 0.5 - gx), b = Math.abs(z + 0.5 - gz); return this.haste * (a > b ? a + 0.414 * b : b + 0.414 * a); };
    let edge = false;
    this.size = 0; const start = (sz - z0) * W + sx - x0; cost[start] = 0; stamp[start] = gen; came[start] = -1; this.push(guess(sx, sz), start);
    while (this.size) {
      const c = this.pop(); if (shut[c] === gen) continue; shut[c] = gen;
      const x = (c % W) + x0, z = Math.floor(c / W) + z0;
      if (Math.abs(x + 0.5 - gx) <= goal && Math.abs(z + 0.5 - gz) <= goal && Math.hypot(x + 0.5 - gx, z + 0.5 - gz) <= goal && there(x, z)) {
        let n = 1; for (let k = c; came[k]! >= 0; k -= DZ[came[k]!]! * W + DX[came[k]!]!) n++;
        const out = new Int32Array(n * 2);
        for (let k = c, i = n - 1; i >= 0; i--) { out[i * 2] = (k % W) + x0; out[i * 2 + 1] = Math.floor(k / W) + z0; const d = came[k]!; if (d >= 0) k -= DZ[d]! * W + DX[d]!; }
        return out;
      }
      if (x === x0 || z === z0 || x === x0 + W - 1 || z === z0 + H - 1) { edge = true; continue; }
      // The four sides come first and say for the corners whether there is room to cut them.
      const g = cost[c]!; let free = 0;
      for (let d = 0; d < 8; d++) {
        if (d > 3 && (free & CORNER[d]!) !== CORNER[d]!) continue; const k = c + DZ[d]! * W + DX[d]!; if (d > 3 && shut[k] === gen) continue;
        const nx = x + DX[d]!, nz = z + DZ[d]!, f = foot(nx, nz);
        if (f === LAND || f === EASY) free |= 1 << d; else if (f !== CRAMP || d > 3) continue;
        const v = g + (d > 3 ? 1.414 : 1) * (f === EASY ? 1 : f === CRAMP ? 14 : 1.25);
        if (shut[k] === gen || (stamp[k] === gen && cost[k]! <= v)) continue;
        cost[k] = v; stamp[k] = gen; came[k] = d; this.push(v + guess(nx, nz), k);
      }
    }
    return edge ? 'edge' : undefined;
  }
  /** Cells found to belong to open country since anything last moved, by tile. A flood that reaches one of them need not go on. */
  private open = new Map<number, Uint8Array>(); private moved = false;
  /** Somewhere the footing changed. */
  shift(): void { this.moved = true; }
  private queue = new Int32Array(1600);
  /** True when everything around the goal is closed off within a small area that does not hold the start. */
  private shutIn(foot: (x: number, z: number) => number, x0: number, z0: number, W: number, H: number, sx: number, sz: number, gx: number, gz: number, goal: number, there: (x: number, z: number) => boolean): boolean {
    if (this.moved) { this.moved = false; this.open.clear(); }
    const gen = ++this.gen, { stamp, queue, open } = this, from = (sz - z0) * W + sx - x0; let n = 0, k0 = NaN, field: Uint8Array | undefined;
    const known = (x: number, z: number): boolean => { const k = keyOf(x >> 6, z >> 6); if (k !== k0) { k0 = k; field = open.get(k); } return !!field && field[(z & 63) * N + (x & 63)] === 1; };
    const r = Math.ceil(goal);
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const x = Math.floor(gx) + a, z = Math.floor(gz) + b, f = foot(x, z); if (Math.hypot(x + 0.5 - gx, z + 0.5 - gz) <= goal && (f === LAND || f === EASY) && there(x, z)) { const k = (z - z0) * W + x - x0; stamp[k] = gen; queue[n++] = k; } }
    for (let q = 0; q < n; q++) {
      const c = queue[q]!; if (c === from) { return false; }
      const x = (c % W) + x0, z = Math.floor(c / W) + z0; if (known(x, z)) return false;
      if (x === x0 || z === z0 || x === x0 + W - 1 || z === z0 + H - 1) { return false; }
      for (let d = 0; d < 4; d++) { const f = foot(x + DX[d]!, z + DZ[d]!), k = c + DZ[d]! * W + DX[d]!; if (f === BLOCK || f === WATER || stamp[k] === gen) continue; if (n >= queue.length) { for (let i = 0; i < n; i++) { const y = queue[i]!, a = (y % W) + x0, b = Math.floor(y / W) + z0, t = keyOf(a >> 6, b >> 6); let o = open.get(t); if (!o) open.set(t, (o = new Uint8Array(N * N))); o[(b & 63) * N + (a & 63)] = 1; } return false; } stamp[k] = gen; queue[n++] = k; }
    }
    return true;
  }

  private push(key: number, cell: number): void {
    if (this.size === this.keys.length) { const k = new Float32Array(this.size * 2), c = new Int32Array(this.size * 2); k.set(this.keys); c.set(this.cells); this.keys = k; this.cells = c; }
    const { keys, cells } = this; let i = this.size++;
    while (i > 0) { const p = (i - 1) >> 1; if (keys[p]! <= key) break; keys[i] = keys[p]!; cells[i] = cells[p]!; i = p; }
    keys[i] = key; cells[i] = cell;
  }
  private pop(): number {
    const { keys, cells } = this, top = cells[0]!, n = --this.size, key = keys[n]!, cell = cells[n]!; let i = 0;
    for (;;) { let m = i * 2 + 1; if (m >= n) break; if (m + 1 < n && keys[m + 1]! < keys[m]!) m++; if (keys[m]! >= key) break; keys[i] = keys[m]!; cells[i] = cells[m]!; i = m; }
    keys[i] = key; cells[i] = cell;
    return top;
  }
}
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];
