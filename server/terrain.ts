// One seeded height field for movement, sight, sound, physics and the rendered mesh.
import { beyond, ground, MID, onWay, realmAt } from '../shared/beyond.ts';
import { CHUNK_SIZE, CHUNK_STEP, CHUNK_VERTS } from '../shared/units.ts';
import { COVER, type Cover, type TerrainChunk } from '../shared/scene.ts';
import { wide, type Biome, type Wide } from '../shared/wide.ts';
import { deepGround, deepRoof, inDeeps } from '../shared/deeps.ts';
import { BEYOND } from './beyond-switch.ts';
import { DEEPS } from './deeps-switch.ts';
import { DELVE } from './delve-switch.ts';
import { chance, clamp, fbm, hash, lerp, noise, smooth } from './util.ts';

export type LandStyle = 'pine' | 'terrace' | 'ruin' | 'forest' | 'cliff';
export interface Land {
  id: string;
  style: LandStyle;
  /** Settled centre, kept level. */
  x: number; z: number;
  /** Centre and size of the land mass. */
  cx: number; cz: number; radius: number;
  /** Bearing in radians of a sheltered bay, if any. */
  bay?: number;
  /** Metres around the settled centre that stay gently level. Absent means 24. */
  core?: number;
  /** True for coast generated from regional coordinates. */
  wild?: boolean;
  /** Seed of the endless land on which this settlement lies. It has no ground of its own then. */
  on?: string;
}
export interface Pad { x: number; z: number; w: number; d: number; yaw: number; h?: number; blend: number; cover?: Cover }
export interface PathLine { points: [number, number][]; width: number }

/** What lies on the ground in each climate of an endless land. */
const LAIN: Record<Biome, Cover> = { sea: COVER.sea, shore: COVER.sand, meadow: COVER.meadow, heath: COVER.grass, wood: COVER.forest, pines: COVER.forest, snow: COVER.grass, marsh: COVER.grass, desert: COVER.sand, broken: COVER.clay, mountain: COVER.rock, ash: COVER.rock, glow: COVER.meadow };
const CELL = 32;
const REGION = 640, MEMO = 1 << 15, LORE = 1 << 19;
const key = (a: number, b: number): string => a + ',' + b;
const cell = (x: number, z: number): number => (Math.floor(x / CELL) + 50_000) * 100_000 + Math.floor(z / CELL) + 50_000;
/** A land with its fixed draws, so that a height costs no string hashing. */
interface Near { l: Land; shore: number; hills: number; core: number }
interface Laid { p: Pad; cos: number; sin: number; hw: number; hd: number }

/** The record of dug ground, 'x,z' by the metre, with a quick index beside it. A height is asked for thousands of times a second and hardly any ground is dug. */
class Dug extends Map<string, number> {
  private quick = new Map<number, number>(); private squares = new Set<number>(); private told: (square: number) => void;
  constructor(from: Iterable<[string, number]>, told: (square: number) => void) { super(); this.told = told; for (const [k, v] of from) this.set(k, v); }
  private mark(k: string, v: number | undefined): void {
    const c = k.indexOf(','), i = Number(k.slice(0, c)), j = Number(k.slice(c + 1)), n = (i + 3e6) * 6e6 + j + 3e6; if (this.quick.get(n) === v) return;
    if (v === undefined) this.quick.delete(n); else this.quick.set(n, v); for (const a of [-2, 2]) for (const b of [-2, 2]) { const s = cell(i + a, j + b); this.squares.add(s); this.told(s); }
  }
  override set(k: string, v: number): this { this.mark(k, v); return super.set(k, v); }
  override delete(k: string): boolean { if (this.has(k)) this.mark(k, undefined); return super.delete(k); }
  override clear(): void { for (const k of [...this.keys()]) this.mark(k, undefined); this.squares.clear(); super.clear(); }
  /** How much the ground here was raised or lowered by hand. */
  at(x: number, z: number): number {
    if (!this.squares.has(cell(x, z))) return 0; const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, n = (ix + 3e6) * 6e6 + iz + 3e6, { quick } = this;
    return lerp(lerp(quick.get(n) ?? 0, quick.get(n + 6e6) ?? 0, fx), lerp(quick.get(n + 1) ?? 0, quick.get(n + 6e6 + 1) ?? 0, fx), fz);
  }
}

export class Terrain {
  readonly seed: number;
  readonly lands: Land[];
  private pads = new Map<number, Laid[]>();
  private paths = new Map<number, PathLine[]>();
  private around = new Map<number, Near[]>();
  /** Counts changes of planned ground, so that caches of it know when to start over. */
  laid = 0;
  private wild = new Map<string, Land | null>();
  /** Height changes made by digging, on a one metre lattice. */
  readonly dug: Dug;
  /** Squares of 32 metres in which people changed the ground, each with the number of its last change, so that whoever remembers something about the land forgets only what is no longer true. */
  readonly edits = new Map<number, number>(); edit = 0;
  revs = new Map<string, number>();

  /** The endless land, in worlds that have it. Lands are only the settlements on it then and shape no ground. */
  readonly wide: Wide | undefined;

  constructor(seed: number, lands: Land[], dug: Map<string, number>) {
    const on = lands.find((l) => l.on !== undefined)?.on; this.wide = on === undefined ? undefined : wide(on); this.seed = seed; this.wild_ = new Float64Array(this.wide ? LORE * 4 : 0).fill(NaN);
    this.lands = lands;
    this.dug = new Dug(dug, (s) => this.edits.set(s, ++this.edit));
  }
  /** The squares changed after a certain change, by their south-west corner. */
  since(edit: number): [number, number][] { const out: [number, number][] = []; if (edit !== this.edit) for (const [s, n] of this.edits) if (n > edit) out.push([(Math.floor(s / 100_000) - 50_000) * CELL, (s % 100_000 - 50_000) * CELL]); return out; }

  addPad(p: Pad): void {
    if (p.h === undefined) p.h = Math.max(1.1, this.height(p.x, p.z));
    const r = Math.hypot(p.w, p.d) / 2 + p.blend;
    for (let i = Math.floor((p.x - r) / CELL); i <= Math.floor((p.x + r) / CELL); i++)
      for (let j = Math.floor((p.z - r) / CELL); j <= Math.floor((p.z + r) / CELL); j++) {
        const k = cell(i * CELL, j * CELL), list = this.pads.get(k), laid: Laid = { p, cos: Math.cos(p.yaw), sin: Math.sin(p.yaw), hw: p.w / 2, hd: p.d / 2 };
        if (list) list.push(laid); else this.pads.set(k, [laid]);
      }
    // Slopes and coarse tiles look a little over the rim.
    this.edit++; for (let i = Math.floor((p.x - r - 2) / CELL); i <= Math.floor((p.x + r + 2) / CELL); i++) for (let j = Math.floor((p.z - r - 2) / CELL); j <= Math.floor((p.z + r + 2) / CELL); j++) this.edits.set(cell(i * CELL, j * CELL), this.edit);
    this.laid++; this.forget();
  }
  addPath(p: PathLine): void {
    const seen = new Set<number>();
    for (let s = 1; s < p.points.length; s++) {
      const a = p.points[s - 1]!, b = p.points[s]!;
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4) + 1;
      for (let i = 0; i <= n; i++) {
        const x = lerp(a[0], b[0], i / n), z = lerp(a[1], b[1], i / n);
        for (const [ox, oz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]] as const) seen.add(cell(x + ox, z + oz));
      }
    }
    this.edit++; for (const k of seen) { const list = this.paths.get(k); if (list) list.push(p); else this.paths.set(k, [p]); this.edits.set(k, this.edit); }
    this.laid++; this.forget();
  }

  /** Unplanned coast far from the board. The same coordinates always give the same land. */
  private regional(x: number, z: number): Land[] {
    const out: Land[] = []; if (this.wide) return out;
    const ri = Math.floor(x / REGION), rj = Math.floor(z / REGION);
    for (let i = ri - 1; i <= ri + 1; i++) for (let j = rj - 1; j <= rj + 1; j++) {
      const k = key(i, j);
      let land = this.wild.get(k);
      if (land === undefined) {
        land = null;
        const cx = (i + 0.3 + 0.4 * chance(this.seed, 'rx', i, j)) * REGION, cz = (j + 0.3 + 0.4 * chance(this.seed, 'rz', i, j)) * REGION;
        const clear = this.lands.every((l) => Math.hypot(l.cx - cx, l.cz - cz) > l.radius + 420) && !(BEYOND.on && beyond(cx * 0.6, MID.z + (cz - MID.z) * 0.7));
        if (clear && chance(this.seed, 'rl', i, j) < 0.38) {
          const styles: LandStyle[] = ['forest', 'cliff', 'forest'];
          land = { id: 'wild_' + i + '_' + j, style: styles[hash(this.seed, i, j) % 3]!, x: cx, z: cz, cx, cz, radius: 55 + 90 * chance(this.seed, 'rr', i, j), wild: true };
        }
        this.wild.set(k, land);
      }
      if (land) out.push(land);
    }
    return out;
  }
  /** Every land that can matter anywhere in one cell. Farther ones lie below the sea floor there. */
  private nearby(x: number, z: number): Near[] {
    const k = cell(x, z);
    let near = this.around.get(k);
    if (!near) {
      const mx = (Math.floor(x / CELL) + 0.5) * CELL, mz = (Math.floor(z / CELL) + 0.5) * CELL;
      near = [...this.lands, ...this.regional(x, z)].filter((l) => Math.hypot(l.cx - mx, l.cz - mz) < l.radius * 1.35 + 60 + CELL * 0.71)
        .map((l) => ({ l, shore: hash(this.seed, l.id), hills: hash(this.seed, l.id, 'h'), core: l.core ?? 24 }));
      this.around.set(k, near);
    }
    return near;
  }
  landsNear(x: number, z: number): Land[] {
    return this.nearby(x, z).map((n) => n.l).filter((l) => Math.hypot(l.cx - x, l.cz - z) < l.radius * 1.35 + 60);
  }
  landAt(x: number, z: number): Land | undefined {
    if (this.height(x, z) < this.level(x, z) - 0.6) return undefined;
    if (this.wide) { let best: Land | undefined, n = 1; for (const l of this.lands) { const d = Math.hypot(l.x - x, l.z - z) / l.radius; if (d < n) { n = d; best = l; } } return best; }
    return this.landsNear(x, z).sort((a, b) => Math.hypot(a.cx - x, a.cz - z) - a.radius - (Math.hypot(b.cx - x, b.cz - z) - b.radius))[0];
  }

  /** Metres inland from the nominal shoreline, negative at sea. */
  private inland({ l, shore: s }: Near, x: number, z: number): number {
    const dx = x - l.cx, dz = z - l.cz;
    const a = Math.atan2(dx, -dz);
    const wobble = noise(s, 5 + Math.cos(a) * 1.7, 5 + Math.sin(a) * 1.7) * 0.7 + noise(s + 3, 20 + Math.cos(a) * 4.5, 20 + Math.sin(a) * 4.5) * 0.3;
    let r = l.radius * (0.86 + 0.28 * wobble);
    if (l.bay !== undefined) {
      const d = Math.atan2(Math.sin(a - l.bay), Math.cos(a - l.bay));
      // Bearings turn quickly near the centre, so the bay only shapes the ground towards the shore.
      r *= 1 - 0.5 * Math.exp((-d * d) / 0.14) * smooth(20, 55, Math.hypot(dx, dz));
    }
    return r - Math.hypot(dx, dz);
  }

  private natural(x: number, z: number): number {
    if (DEEPS.on && inDeeps(x, z)) return deepGround(x, z);
    if (BEYOND.on && beyond(x, z)) return ground(x, z);
    if (this.wide) return this.wild_[this.nature(x, z) + 2]!;
    let h = -8.5 + 2.5 * noise(this.seed + 91, x / 60, z / 60);
    for (const near of this.nearby(x, z)) {
      const { l, hills: s, core } = near, e = this.inland(near, x, z);
      let v: number;
      if (e < 0) v = Math.max(-9, e * 0.15 - 0.02);
      else {
        const settled = l.wild ? 1 : smooth(core, core + 38, Math.hypot(x - l.x, z - l.z));
        const deep = smooth(14, 52, e) * settled;
        const n = fbm(s, x / 42, z / 42);
        if (l.style === 'terrace') {
          const raw = 1.3 + Math.max(0, e - 12) * 0.075 + n * 8 * deep;
          const step = 1.7, f = raw / step, base = Math.floor(f);
          v = e < 12 ? e * 0.11 : lerp(raw, (base + smooth(0.62, 0.95, f - base)) * step, 0.75 * settled);
        } else if (l.style === 'cliff') {
          const side = smooth(-0.3, 0.5, Math.sin(Math.atan2(x - l.cx, -(z - l.cz)) + s));
          v = lerp(e * 0.11, 0.6 + smooth(1, 9, e) * 6.5, side) + smooth(10, 45, e) * (1.6 + n * 5);
        } else if (l.style === 'ruin') v = e < 10 ? e * 0.12 : 1.2 + (e - 10) * 0.04 + n * 3.4 * deep;
        else v = e < 12 ? e * 0.11 : 1.32 + (e - 12) * 0.045 + n * (l.style === 'forest' ? 9 : 12) * deep;
      }
      h = Math.max(h, v);
    }
    return h;
  }

  /** Height and water of endless land by nature, for places asked for lately. Neither ever changes, so digging and building leave it alone. x, z, height, water. */
  private readonly wild_: Float64Array;
  private nature(x: number, z: number): number {
    const m = this.wild_, i = ((Math.imul(Math.round(x * 64), 73856093) ^ Math.imul(Math.round(z * 64), 19349663)) >>> 13 & (LORE - 1)) * 4; if (m[i] === x && m[i + 1] === z) return i;
    m[i + 2] = this.wide!.height(x, z); m[i + 3] = this.wide!.water(x, z); m[i] = x; m[i + 1] = z; return i;
  }
  /** Heights asked for lately. The same few points are asked for again and again while somebody plans a way. */
  private memoX = new Float64Array(MEMO).fill(NaN); private memoZ = new Float64Array(MEMO); private memoH = new Float64Array(MEMO);
  /** The ground changed in a way that only the caller knows of. */
  forget(): void { this.memoX.fill(NaN); }
  height(x: number, z: number): number {
    const i = (Math.imul(Math.round(x * 64), 73856093) ^ Math.imul(Math.round(z * 64), 19349663)) >>> 0 & (MEMO - 1);
    if (this.memoX[i] === x && this.memoZ[i] === z) return this.memoH[i]!;
    const h = this.survey(x, z); this.memoX[i] = x; this.memoZ[i] = z; this.memoH[i] = h; return h;
  }
  private survey(x: number, z: number): number {
    return this.shaped(x, z, this.natural(x, z));
  }
  /** Ground as people have made it, over what nature gave. */
  shaped(x: number, z: number, h: number): number {
    const pads = this.pads.get(cell(x, z));
    if (pads) for (const { p, cos, sin, hw, hd } of pads) {
      const dx = x - p.x, dz = z - p.z, ox = Math.max(0, Math.abs(dx * cos - dz * sin) - hw), oz = Math.max(0, Math.abs(dx * sin + dz * cos) - hd);
      const o = Math.hypot(ox, oz);
      if (o < p.blend) h = lerp(p.h!, h, smooth(0, p.blend, o));
    }
    return this.dug.size ? h + this.dug.at(x, z) : h;
  }

  /** Whether a square of endless land is without halls and passages, whose walls need a closer look. */
  plain(x: number, z: number, size: number): boolean { if (!this.wide) return false; for (const a of [-2, size + 2]) for (const b of [-2, size + 2]) if (this.wide.rooms(x + a, z + b).length) return false; return true; }
  /** Height at which the water of this place lies at rest: 0 for the sea and wherever there is none, more in rivers and lakes. */
  level(x: number, z: number): number { return this.wide && !(DEEPS.on && inDeeps(x, z)) && !(BEYOND.on && beyond(x, z)) ? this.wild_[this.nature(x, z) + 3]! : 0; }
  /** Underside of the rock over a hall or a cave. */
  roof(x: number, z: number): number | undefined { if (DEEPS.on && inDeeps(x, z)) return deepRoof(x, z); return this.wide && !(BEYOND.on && beyond(x, z)) ? this.wide.roof(x, z) : undefined; }

  dig(x: number, z: number, depth: number): [number, number][] {
    const ix = Math.round(x), iz = Math.round(z);
    const touched = new Set<string>();
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const k = key(ix + i, iz + j);
      this.dug.set(k, clamp((this.dug.get(k) ?? 0) + depth * (i || j ? 0.4 : 1), -2.5, 2.5));
      touched.add(key(Math.floor((ix + i) / CHUNK_SIZE), Math.floor((iz + j) / CHUNK_SIZE)));
    }
    for (const k of touched) this.revs.set(k, (this.revs.get(k) ?? 1) + 1); this.forget();
    return [...touched].map((k) => k.split(',').map(Number) as [number, number]);
  }

  slope(x: number, z: number): number {
    return Math.hypot(this.height(x + 0.7, z) - this.height(x - 0.7, z), this.height(x, z + 0.7) - this.height(x, z - 0.7)) / 1.4;
  }
  onPath(x: number, z: number): boolean {
    if (DEEPS.on && inDeeps(x, z)) return false;
    if (BEYOND.on && beyond(x, z)) return onWay(x, z);
    return !!this.wide?.road(x, z) || this.trodden(x, z);
  }
  /** On a path that people laid. */
  trodden(x: number, z: number): boolean {
    const near = this.paths.get(cell(x, z));
    if (!near) return false;
    for (const p of near) for (let i = 1; i < p.points.length; i++) {
      const a = p.points[i - 1]!, b = p.points[i]!;
      const vx = b[0] - a[0], vz = b[1] - a[1];
      const f = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz || 1), 0, 1);
      if (Math.hypot(a[0] + vx * f - x, a[1] + vz * f - z) < p.width / 2 + 0.5 * noise(this.seed + 5, x / 2, z / 2)) return true;
    }
    return false;
  }
  cover(x: number, z: number): Cover {
    const h = this.height(x, z);
    if (h < this.level(x, z) - 0.05) return COVER.sea; if (DEEPS.on && inDeeps(x, z)) return COVER.rock;
    if (BEYOND.on && beyond(x, z)) { const steep = this.slope(x, z) > 0.8, realm = realmAt(z); return this.onPath(x, z) ? COVER.path : steep ? COVER.rock : realm === 'high' ? (fbm(this.seed + 31, x / 26, z / 26) > 0.5 ? COVER.meadow : COVER.grass) : realm === 'shore' ? COVER.sand : COVER.rock; }
    const pads = this.pads.get(cell(x, z));
    if (pads) for (const { p, cos, sin, hw, hd } of pads) if (p.cover !== undefined) {
      const dx = x - p.x, dz = z - p.z;
      if (Math.abs(dx * cos - dz * sin) <= hw + 0.3 && Math.abs(dx * sin + dz * cos) <= hd + 0.3) return p.cover;
    }
    if (h < 1.05) return COVER.sand;
    if (this.onPath(x, z)) return COVER.path;
    if (this.wide) return this.wide.roof(x, z) !== undefined || this.slope(x, z) > 0.8 ? COVER.rock : LAIN[this.wide.biome(x, z)];
    const style = this.landAt(x, z)?.style ?? 'forest';
    if (this.slope(x, z) > 0.8) return style === 'terrace' || style === 'cliff' ? COVER.clay : COVER.rock;
    const n = fbm(this.seed + 31, x / 26, z / 26);
    if (style === 'pine' || style === 'forest') return n > 0.47 ? COVER.forest : COVER.grass;
    if (style === 'ruin') return n > 0.55 ? COVER.rock : COVER.grass;
    return n > 0.42 ? COVER.meadow : COVER.grass;
  }

  /** Squares that pads, paths or spades have changed, 'cx,cz'. */
  changed(): Set<string> {
    const out = new Set<string>(), add = (x0: number, x1: number, z0: number, z1: number): void => { for (let i = Math.floor(x0 / CHUNK_SIZE); i <= Math.floor(x1 / CHUNK_SIZE); i++) for (let j = Math.floor(z0 / CHUNK_SIZE); j <= Math.floor(z1 / CHUNK_SIZE); j++) out.add(key(i, j)); };
    for (const k of [...this.pads.keys(), ...this.paths.keys()]) { const i = Math.floor(k / 100_000) - 50_000, j = k % 100_000 - 50_000; add(i * CELL - 0.1, (i + 1) * CELL, j * CELL - 0.1, (j + 1) * CELL); }
    for (const k of this.revs.keys()) out.add(k); for (const k of this.dug.keys()) { const [x, z] = k.split(',').map(Number) as [number, number]; add(x - 1, x + 1, z - 1, z + 1); } return out;
  }
  chunk(cx: number, cz: number): TerrainChunk {
    const heights = new Float32Array(CHUNK_VERTS * CHUNK_VERTS);
    const cover = new Uint8Array(CHUNK_VERTS * CHUNK_VERTS);
    for (let j = 0; j < CHUNK_VERTS; j++) for (let i = 0; i < CHUNK_VERTS; i++) {
      const x = cx * CHUNK_SIZE + i * CHUNK_STEP, z = cz * CHUNK_SIZE + j * CHUNK_STEP;
      heights[j * CHUNK_VERTS + i] = this.height(x, z);
      // Earth that was thrown up or dug away lies bare.
      cover[j * CHUNK_VERTS + i] = DELVE.on && this.dug.size && Math.abs(this.dug.at(x, z)) > 0.15 ? COVER.soil : this.cover(x, z);
    }
    return { cx, cz, rev: this.revs.get(key(cx, cz)) ?? 1, heights: Buffer.from(heights.buffer).toString('base64'), cover: Buffer.from(cover).toString('base64') };
  }
}
