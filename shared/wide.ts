// An endless land from one seed: seas, climates, ranges, rivers that run down to them, ruins and rare places.
// Pure, and every point is worked out from its surroundings alone, so whoever makes a square, whenever, makes the same one.
import { MID } from './beyond.ts';
import type { Id } from './units.ts';

export type Biome = 'sea' | 'shore' | 'meadow' | 'heath' | 'wood' | 'pines' | 'snow' | 'marsh' | 'desert' | 'broken' | 'mountain' | 'ash' | 'glow';
export type Ore = 'iron' | 'copper' | 'coal' | 'clay' | 'salt' | 'silver' | 'crystal';
/** What a place is like, from 0 to 1 where nothing else is said. */
export interface Spot {
  height: number;
  /** Height of the water surface that belongs here. The place is under water where the ground lies lower. */
  water: number;
  biome: Biome;
  /** How well a field would do. */ soil: number;
  /** Bare rock and loose stone. */ stone: number;
  /** How thick trees stand. */ wood: number;
  /** Yearly mean in degrees. */ warmth: number;
  /** Rain and ground water. */ wet: number;
  ore?: Ore;
}
export type RelicKind = 'ruin' | 'tower' | 'ring' | 'cave' | 'shaft' | 'sunken';
/** A place with a past. What stands or lies there is for others to say, here it only has its ground. */
export interface Relic {
  /** 'relic_' and its square, the same for ever. */ id: Id;
  kind: RelicKind; x: number; z: number;
  /** Height of its ground, at the bottom for a sunken one. */ y: number;
  /** Bearing of its way in, out of the slope where there is one. */ yaw: number;
  /** Level ground round it. */ r: number;
  /** 0 beside the first homes, 1 far from everybody. */ far: number;
  /** A draw of its own from 0 to 1. */ luck: number;
  biome: Biome;
}
/** One wild plant. The engine knows only its kind, the page draws it by its form. */
export interface Growth { /** 'w_', its square and its number there. */ id: Id; kind: 'pine' | 'birch' | 'bush' | 'berries' | 'herb' | 'reeds' | 'flax'; form?: 'old' | 'dead' | 'glow' | 'thorn' | 'white'; x: number; y: number; z: number; yaw: number; scale: number }
/** Side of a square of plants, the same as a square of ground in the page. */
export const PLOT = 64;
/** Hollow ground: a floor with walls of rock or earth round it, and a roof over it unless it lies open. w runs along x and d along z before yaw turns it. */
export interface Room { x: number; z: number; w: number; d: number; yaw: number; floor: number; /** Height of the vault above the floor. */ high: number; open?: boolean; round?: boolean; /** Height of the floor at the far end (+z before turning) of a sloping passage. */ to?: number }
/** What is hollow at a relic or a home. Pure, for server and page ask it on their own. */
export type Digger = (at: Relic | Home, land: Wide) => Room[];
const diggers: Digger[] = [];
/** Adds hollow ground to every land. To be called while the module loads, before any land is made, on the server and in the page alike. Rooms have to lie within 150 metres of a relic and 460 of a home. */
export const digs = (d: Digger): void => { diggers.push(d); };
export type HomeLand = 'open' | 'wood' | 'deep' | 'dry';
/** A good place for a first settlement: level ground of 80 metres round the middle, water near, out of sight of every other. */
export interface Home {
  id: Id; label: string; x: number; z: number; radius: number; level: number; land: HomeLand;
  /** Nearest water to drink. */ water?: { x: number; z: number }; /** Bearing to it, 0 to the north and clockwise. */ bay?: number;
  /** Landing place, where the sea or a navigable river is near. */ shore?: { x: number; z: number };
  /** Level rise of about 90 metres with room for great walls, near the village. */ hill?: { x: number; z: number; r: number; y: number };
}

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hashOf = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); return (h ^ (h >>> 13)) | 0; };

/** Distance between the nodes of the river net. */
const NET = 420, ROW = NET * 0.866, CELL = 128;
/** One node of the net. Water runs on to the lowest neighbour, and stays as a lake where there is none. */
interface Node { x: number; z: number; high: number; level: number; sea: boolean; to?: Node | null; spills?: boolean; i: number; j: number; flow: number; lake: number }
interface Reach { ax: number; az: number; bx: number; bz: number; la: number; lb: number; wa: number; wb: number; ford: number; road: boolean; len: number }
interface Pool { x: number; z: number; r: number; level: number; s: number }
interface Around { reaches: Reach[]; pools: Pool[]; homes: Home[]; relics?: Relic[]; rooms?: Cut[] }
interface Cut { r: Room; cos: number; sin: number }
/** One square holds one relic at most. */
const SQUARE = 640;
/** Weights of the climates at a place. */
export interface Climate { warm: number; wet: number; meadow: number; heath: number; wood: number; pines: number; snow: number; marsh: number; desert: number; broken: number; ash: number; glow: number }

/** The shape of the land that new worlds are founded on. A world keeps the one it was founded with for ever, so a change to anything that moves ground, water, plants, homes, relics or halls needs a new number here and leaves the old way beside the new one, asked for by `this.form`. Form 1 is closed: `node ops/landprint.ts` has to print c7c0b58e for first-light and 0450850b for blue-heron. */
export const FORM = 1;
/** Seed and form in one, as a world keeps it: 'v1:some words'. */
export const landKey = (seed: string, form = FORM): string => 'v' + form + ':' + seed;
const KEYED = /^v(\d+):([^]*)$/;
/** The seed alone, as somebody typed it. */
export const seedOf = (key: string): string => KEYED.exec(key)?.[2] ?? key;

export class Wide {
  readonly seed: string; readonly form: number; /** Both together, as a world keeps them. */ readonly key: string;
  private s: number;
  private ox = 0; private oz = 0;
  private nodes = new Map<number, Node>();
  private near = new Map<number, Around>();
  /** First places to live, one of each land and a second one in open country. */
  homes: Home[] = [];

  constructor(key: string) {
    const m = KEYED.exec(key), seed = seedOf(key); this.form = m ? Number(m[1]) : FORM; if (this.form < 1 || this.form > FORM) throw new Error('This world lies on land of form ' + this.form + ', and this program only knows the land up to form ' + FORM + '. Open it with a program that is as new as the one it was founded with.');
    this.seed = seed; this.key = landKey(seed, this.form); this.s = hashOf('land ' + seed);
    // The middle of the map goes to the middle of a large mainland, so that every world begins near nought.
    let best = -1e9, bx = 0, bz = 0;
    for (let k = 0; k < 420; k++) {
      const r = Math.sqrt(k) * 900, a = k * 2.39996, x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r); this.ox = x; this.oz = z; this.cx = NaN;
      let land = 0; for (const [u, v] of RING) land += clamp(this.inland(u * 2600, v * 2600) / 500, -1, 1.2); const v = land + this.variety() * 2.4 - r / 9000; if (v > best) { best = v; bx = x; bz = z; }
    }
    this.ox = bx; this.oz = bz; this.cx = NaN; this.homes = this.settle(); this.near.clear(); this.gx = NaN; this.settled = true;
  }
  /** How many kinds of land for a people lie round the middle. */
  private variety(): number { const seen = new Set<string>(); for (const [u, v] of RING) { const c = this.climate(u * 1500, v * 1500); if (c.meadow > 0.5) seen.add('open'); if (c.wood > 0.45) seen.add('wood'); if (c.broken + c.desert > 0.45) seen.add('dry'); if (this.range(u * 1500, v * 1500) > 0.25) seen.add('deep'); } return seen.size; }

  /** A fixed draw for whole numbers. */
  draw(i: number, j: number, k: number): number { let h = (Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k + this.s, 2147483629)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 1911520717); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }
  noise(x: number, z: number, k: number): number { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * f * (f * (f * 6 - 15) + 10), w = g * g * g * (g * (g * 6 - 15) + 10); return lerp(lerp(this.draw(i, j, k), this.draw(i + 1, j, k), u), lerp(this.draw(i, j + 1, k), this.draw(i + 1, j + 1, k), u), w); }
  /** Every finer layer is turned against the one before, or the squares of the noise would show in the hills. */
  private layers(x: number, z: number, k: number): number { const a = x * 1.68 - z * 1.26, b = x * 1.26 + z * 1.68; return this.noise(x, z, k) * 0.56 + this.noise(a, b, k + 1) * 0.29 + this.noise(a * 1.68 - b * 1.26, a * 1.26 + b * 1.68, k + 2) * 0.15; }
  /** A broad field for climates and ranges, turned and with uneven borders. */
  private field(x: number, z: number, size: number, k: number): number { const a = (x * 0.79 - z * 0.61) / size, b = (x * 0.61 + z * 0.79) / size; return clamp((this.noise(a, b, k) * 0.6 + this.noise(b * 1.9 + a * 0.7 + 7, b * 0.7 - a * 1.9, k + 1000) * 0.27 + this.noise(a * 4.4 - b * 1.3, b * 4.4 + a * 1.3, k + 2000) * 0.13 - 0.5) * 1.45 + 0.5, 0, 1); }
  /** Sharp crests with rounded hollows between them, 0 to 1. */
  private crests(x: number, z: number, k: number, n = 4): number { let v = 0, w = 0.55, a = x * 0.83 - z * 0.56 + (this.noise(x * 1.3, z * 1.3, k + 9) - 0.5) * 0.7, b = x * 0.56 + z * 0.83 + (this.noise(x * 1.3, z * 1.3, k + 8) - 0.5) * 0.7; for (let i = 0; i < n; i++) { const q = 1 - Math.abs(2 * this.noise(a, b, k + i) - 1); v += q * q * w; w *= 0.48; const c = a * 1.7 - b * 1.2; b = a * 1.2 + b * 1.7; a = c; } return v; }

  /** Roughly the metres to the sea, negative out at sea. Round the land of the dead there is nothing but sea. */
  private inland(x: number, z: number): number {
    const moat = Math.max(Math.abs(x) - 2500, Math.abs(z - MID.z) - 2800); if (moat < 0) return Math.max(moat, -400);
    x += this.ox; z += this.oz; const wx = x + 1500 * (this.noise(x / 3100, z / 3100, 1) - 0.5), wz = z + 1500 * (this.noise(x / 3100, z / 3100, 2) - 0.5);
    const c = this.field(wx, wz, 6800, 3) * 0.9 + this.noise(x / 1150, z / 1150, 5) * 0.1;
    return Math.min(moat, (c - 0.42) * 5200 + (this.noise(x / 310, z / 310, 6) - 0.5) * 110 + (this.noise(x / 74, z / 74, 7) - 0.5) * 22);
  }
  /** Nearness to the line of a mountain range, 0 to 1. Gaps in it are the passes. */
  private range(x: number, z: number): number {
    x += this.ox; z += this.oz; const wx = x + 420 * (this.noise(x / 620, z / 620, 11) - 0.5), wz = z + 420 * (this.noise(x / 620, z / 620, 12) - 0.5), line = Math.abs(2 * this.field(wx, wz, 5200, 13) - 1);
    if (line > 0.3) return 0; const whole = smooth(0.36, 0.56, this.field(x, z, 2600, 14)), pass = 1 - 0.72 * smooth(0.74, 0.86, this.noise(x / 420, z / 420, 15)); 
    // Clefts wind through every range here and there. They are the short ways across, and whoever does not know them has to go round.
    const cleft = Math.abs(this.noise(x / 1250, z / 1250, 16) - 0.5 + 0.03 * (this.noise(x / 190, z / 190, 17) - 0.5)); return smooth(0.3, 0.02, line) * whole * pass * (1 - 0.94 * smooth(0.2, 0.025, cleft));
  }
  private cx = NaN; private cz = NaN; private last: Climate = NONE;
  climate(x: number, z: number): Climate { if (x !== this.cx || z !== this.cz) { this.last = this.weigh(x, z); this.cx = x; this.cz = z; } return this.last; }
  private weigh(x: number, z: number): Climate {
    const u = x + this.ox, v = z + this.oz, k = 130 * (this.noise(u / 170, v / 170, 21) - 0.5), a = u + k, b = v + k * 0.7;
    const warm = this.field(a, b, 4600, 22), wet = this.field(a, b, 3500, 24);
    const cold = smooth(0.3, 0.22, warm), snow = smooth(0.17, 0.1, warm), hot = smooth(0.6, 0.68, warm), dry = smooth(0.4, 0.32, wet), damp = smooth(0.57, 0.65, wet), soaked = smooth(0.82, 0.88, wet);
    const odd = smooth(0.84, 0.89, this.field(a, b, 1700, 26)), kind = this.noise(a / 5000, b / 5000, 27) > 0.5, mild = (1 - cold) * (1 - odd), far = smooth(0.33, 0.4, warm);
    const c: Climate = { warm, wet, ash: kind ? odd : 0, glow: kind ? 0 : odd, snow: cold * snow * (1 - odd), pines: cold * (1 - snow) * (1 - odd), desert: mild * dry * hot, broken: mild * dry * (1 - hot) * far, marsh: mild * soaked, wood: mild * damp * (1 - soaked), meadow: 0, heath: 0 };
    const rest = mild * (1 - dry) * (1 - damp), poor = smooth(0.55, 0.66, this.noise(a / 1300, b / 1300, 28)); c.heath = rest * poor + mild * dry * (1 - hot) * (1 - far); c.meadow = rest * (1 - poor); return c;
  }

  /** The land in broad strokes, without waters. It decides where rivers run. */
  private broad(x: number, z: number, e = this.inland(x, z), r = this.range(x, z)): number {
    if (e < 0) return Math.max(-14, e * 0.045); const u = x + this.ox, v = z + this.oz, up = smooth(20, 700, e);
    return 1.2 + Math.min(e, 2600) * 0.02 + up * (this.noise(u / 1900, v / 1900, 31) * 22 + smooth(0.5, 0.85, this.field(u, v, 4000, 32)) * 44) + smooth(20, 320, e) * r * 120;
  }
  private raw(x: number, z: number): number {
    const e = this.inland(x, z), u = x + this.ox, v = z + this.oz;
    if (e < 0) return Math.max(-14, e < -40 ? -2.4 + (e + 40) * 0.05 : e * 0.06) + 2.5 * smooth(-90, -200, e) * (this.noise(u / 60, v / 60, 33) - 0.5);
    const c = this.climate(x, z), r = this.range(x, z), up = smooth(12, 150, e), hills = this.noise(u / 900, v / 900, 34);
    let y = this.broad(x, z, e, 0);
    const mild = c.meadow + c.wood + c.pines + c.snow + c.heath + c.glow;
    y += up * ((this.layers(u / 210, v / 210, 35) - 0.45) * (c.meadow * 13 + c.heath * 20 + c.wood * 27 + c.pines * 30 + c.snow * 22 + c.glow * 18 + c.ash * 24 + c.desert * 8 + c.marsh * 3) * (0.35 + 1.3 * hills) + (this.layers(u / 47, v / 47, 38) - 0.5) * (2 + 5 * (c.wood + c.pines + c.heath) + 3 * mild * hills));
    if (r > 0) { const t = smooth(20, 320, e); y += t * r ** 1.15 * (70 + 235 * this.crests(u / 330, v / 330, 41)) + t * (this.crests(u / 78, v / 78, 51, 2) - 0.35) * 32 * smooth(0.05, 0.4, r); }
    if (c.desert > 0.01) y += up * c.desert * 7 * this.crests(u / 120 + v / 400, v / 190, 61, 2) ** 1.5;
    if (c.ash > 0.01) y += up * c.ash * (20 * this.crests(u / 95, v / 95, 66, 3) - 6);
    if (c.broken > 0.01) {
      // Flat tops, walls with a step half way, and dry gorges.
      const edge = smooth(0.34, 0.5, c.broken + 0.16 * (this.layers(u / 80, v / 80, 71) - 0.5)), table = this.layers(u / 150, v / 150, 74), cut = Math.abs(this.noise(u / 210, v / 210, 77) - 0.5 + 0.12 * (this.noise(u / 48, v / 48, 78) - 0.5));
      y += up * smooth(120, 400, e) * edge * (13 + 13 * smooth(0.545, 0.595, table) + 14 * smooth(0.625, 0.675, table) - 19 * smooth(0.062, 0.02, cut)) * (1 - r);
    }
    // The beach rises gently out of the water, whatever comes behind it.
    return e < 26 ? lerp(e * 0.055, Math.max(y, 1.3), smooth(10, 26, e)) : Math.max(y, 1.3);
  }

  private node(i: number, j: number): Node {
    const k = (i + 3e6) * 6e6 + j + 3e6; let n = this.nodes.get(k); if (n) return n;
    const x = (i + (j & 1) * 0.5 + 0.52 * (this.draw(i, j, 81) - 0.5)) * NET, z = j * ROW + 0.5 * NET * (this.draw(i, j, 82) - 0.5), e = this.inland(x, z), high = this.broad(x, z, e);
    n = { x, z, i, j, high, level: Math.max(0, high - 1.6), sea: e < 0, flow: -1, lake: 0 }; this.nodes.set(k, n); return n;
  }
  private beside(n: Node): Node[] { const o = n.j & 1; return [this.node(n.i - 1, n.j), this.node(n.i + 1, n.j), this.node(n.i - 1 + o, n.j - 1), this.node(n.i + o, n.j - 1), this.node(n.i - 1 + o, n.j + 1), this.node(n.i + o, n.j + 1)]; }
  /** The next ring of nodes. A full lake finds its way out over the lowest of them. */
  private second(n: Node): Node[] { const near = this.beside(n), all = new Set<Node>(); for (const m of near) for (const o of this.beside(m)) if (o !== n && !near.includes(o)) all.add(o); return [...all]; }
  private onward(n: Node): Node | undefined {
    if (n.sea) return undefined; if (n.to !== undefined) return n.to ?? undefined; let best: Node | undefined; const lowest = (of: Node[]): void => { for (const m of of) if (m.high < n.high && (!best || m.high < best.high)) best = m; };
    lowest(this.beside(n)); if (!best) { n.spills = true; lowest(this.second(n)); } n.to = best ?? null; return best;
  }
  /** Everything that rains down above a node. Water only runs down, so the way up always ends. */
  private flow(n: Node): number {
    if (n.flow >= 0) return n.flow; let f = n.sea ? 0 : 0.35 + 1.3 * this.climate(n.x, n.z).wet; for (const m of [...this.beside(n), ...this.second(n)]) if (this.onward(m) === n) f += this.flow(m); n.flow = f;
    if (!n.sea) { this.onward(n); const end = n.spills; if (end ? f > 1.6 : f > 5 && this.draw(n.i, n.j, 83) < 0.13) n.lake = (end ? 62 : 48) + 95 * this.draw(n.i, n.j, 84) * Math.min(1, f / 14); } return f;
  }
  private static width(f: number): number { return f < 1.9 ? 0 : clamp(0.9 + 1.75 * Math.sqrt(f - 1.6), 1.2, 21); }

  private around(x: number, z: number): Around {
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL), k = (ci + 3e6) * 6e6 + cj + 3e6; let a = this.near.get(k); if (a) return a;
    if (this.nodes.size > 60_000) this.nodes.clear(); const mx = (ci + 0.5) * CELL, mz = (cj + 0.5) * CELL, j0 = Math.round(mz / ROW), i0 = Math.round(mx / NET);
    a = { reaches: [], pools: [], homes: this.homes.filter((h) => Math.abs(h.x - mx) < 600 && Math.abs(h.z - mz) < 600) };
    for (let j = j0 - 4; j <= j0 + 4; j++) for (let i = i0 - 4; i <= i0 + 4; i++) {
      const n = this.node(i, j); if (n.sea) continue; const f = this.flow(n), to = this.onward(n);
      if (n.lake && Math.hypot(n.x - mx, n.z - mz) < n.lake * 1.35 + 270) a.pools.push({ x: n.x, z: n.z, r: n.lake, level: n.level, s: this.draw(i, j, 85) * 1000 });
      if (!to) continue; const w = Wide.width(f); if (!w) continue;
      const r: Reach = { ax: n.x, az: n.z, bx: to.x, bz: to.z, la: n.level, lb: to.level, wa: w, wb: to.sea ? w * 1.7 : Math.max(w, Wide.width(this.flow(to)) * 0.8), ford: f < 26 ? 0.25 + 0.5 * this.draw(i, j, 86) : -1, road: this.draw(i >> 3, j >> 3, 87) < 0.42, len: Math.hypot(to.x - n.x, to.z - n.z) };
      if (span(r, mx, mz)[0] < CELL * 0.75 + 320) a.reaches.push(r);
    }
    if (this.near.size > 30_000) this.near.clear(); this.near.set(k, a); return a;
  }
  /** The bends of the rivers: the net stays straight and a place looks for itself in it a little aside. */
  private bend(x: number, z: number): [number, number] { const u = x + this.ox, v = z + this.oz; return [x + 105 * (this.noise(u / 230, v / 230, 91) - 0.5) + 26 * (this.noise(u / 62, v / 62, 92) - 0.5), z + 105 * (this.noise(u / 230, v / 230, 93) - 0.5) + 26 * (this.noise(u / 62, v / 62, 94) - 0.5)]; }

  private relicsIn = new Map<number, Relic | null>(); private settled = false;
  /** The relic of a square, if it has one. */
  private relicOf(i: number, j: number): Relic | null {
    const k = (i + 3e6) * 6e6 + j + 3e6; let q = this.relicsIn.get(k); if (q !== undefined) return q; q = null;
    let far = 1e9, x = 0, z = 0; const luck = this.draw(i, j, 130);
    for (let t = 0; t < 5 && !q; t++) {
      x = Math.round((i + 0.12 + 0.76 * this.draw(i, j, 131 + t)) * SQUARE); z = Math.round((j + 0.12 + 0.76 * this.draw(i, j, 141 + t)) * SQUARE); far = Math.min(...this.homes.map((h) => Math.hypot(h.x - x, h.z - z)), 1e9);
      if (far < 480) continue; if (this.draw(i, j, 129) > 0.2 + 0.5 * smooth(600, 4500, far)) break; this.lower(x, z); const y = this.gy, w = this.gw, sea = y < w, r = this.range(x, z), pick = this.draw(i, j, 128), g = (d: number): [number, number] => { this.lower(x + d, z); const a = this.gy; this.lower(x - d, z); const b = this.gy; this.lower(x, z + d); const c = this.gy; this.lower(x, z - d); return [(a - b) / (2 * d), (c - this.gy) / (2 * d)]; }, [gx, gz] = g(14), steep = Math.hypot(gx, gz);
      if (sea ? w > 0.01 || y > -4 || y < -12 : y < w + 1.2 || y < 1.6) continue; if (!sea && steep > (r > 0.2 ? 1.1 : 0.42)) continue;
      const biome = this.climateKind(x, z), dry = biome === 'broken' || biome === 'desert' || biome === 'ash', kind: RelicKind = sea ? 'sunken' : steep > 0.3 || r > 0.2 ? 'cave' : pick < 0.3 ? 'shaft' : dry ? (pick < 0.75 ? 'ruin' : 'tower') : pick < 0.6 ? 'ruin' : pick < 0.8 ? 'ring' : 'tower';
      q = { id: 'relic_' + i + '_' + j, kind, x, z, y: Math.round(y * 10) / 10, yaw: steep > 0.02 ? Math.atan2(-gx, gz) : luck * 6.283, r: kind === 'cave' ? 7 : kind === 'sunken' ? 34 : kind === 'ruin' ? 20 : 12, far: smooth(480, 5200, far), luck, biome };
    }
    if (this.relicsIn.size > 20_000) this.relicsIn.clear(); this.relicsIn.set(k, q); this.gx = NaN; return q;
  }
  /** All places with a past whose middle lies within reach of a point. */
  relics(x: number, z: number, reach: number): Relic[] { const out: Relic[] = []; for (let i = Math.floor((x - reach) / SQUARE); i <= Math.floor((x + reach) / SQUARE); i++) for (let j = Math.floor((z - reach) / SQUARE); j <= Math.floor((z + reach) / SQUARE); j++) { const q = this.relicOf(i, j); if (q && Math.hypot(q.x - x, q.z - z) <= reach) out.push(q); } return out; }
  /** Hollow ground near a point. */
  rooms(x: number, z: number): readonly Room[] { return this.cuts(x, z).map((c) => c.r); }
  private dugAt = new Map<Id, Cut[]>();
  private dig(at: Relic | Home): Cut[] { let c = this.dugAt.get(at.id); if (!c) { c = diggers.flatMap((d) => d(at, this)).map((r) => ({ r, cos: Math.cos(r.yaw), sin: Math.sin(r.yaw) })); if (this.dugAt.size > 4000) this.dugAt.clear(); this.dugAt.set(at.id, c); } return c; }
  private cuts(x: number, z: number): Cut[] {
    const a = this.around(x, z); if (a.rooms) return a.rooms; const mx = (Math.floor(x / CELL) + 0.5) * CELL, mz = (Math.floor(z / CELL) + 0.5) * CELL, near = (c: Cut): boolean => Math.hypot(c.r.x - mx, c.r.z - mz) < Math.hypot(c.r.w, c.r.d) / 2 + CELL * 0.71 + 4;
    a.relics = this.relics(mx, mz, CELL * 0.71 + 60); a.rooms = [...this.relics(mx, mz, CELL * 0.71 + 150), ...a.homes].flatMap((q) => this.dig(q)).filter(near); this.gx = NaN; return a.rooms;
  }
  /** Which hollow holds this place, how far inside its walls it lies and how high its floor is there. */
  private within(x: number, z: number): { c: Cut; o: number; floor: number } | undefined {
    if (!this.settled) return undefined; let best: { c: Cut; o: number; floor: number } | undefined;
    for (const c of this.cuts(x, z)) { const { r } = c, dx = x - r.x, dz = z - r.z, a = dx * c.cos + dz * c.sin, b = dz * c.cos - dx * c.sin, o = r.round ? (Math.hypot(a / (r.w / 2), b / (r.d / 2)) - 1) * Math.min(r.w, r.d) / 2 : Math.max(Math.abs(a) - r.w / 2, Math.abs(b) - r.d / 2), floor = r.to === undefined ? r.floor : lerp(r.floor, r.to, clamp(b / r.d + 0.5, 0, 1)); if (o < 1.4 && (!best || (o <= 0) !== (best.o <= 0) ? o <= 0 || !best : floor < best.floor)) best = { c, o, floor }; }
    return best;
  }
  /** Underside of the rock above this place, if it lies in a covered hollow. */
  roof(x: number, z: number): number | undefined { const h = this.within(x, z); if (!h || h.o > 0.4 || h.c.r.open) return undefined; return h.floor + h.c.r.high * (0.55 + 0.45 * Math.sqrt(clamp(-h.o / (Math.min(h.c.r.w, h.c.r.d) / 2), 0, 1))); }
  /** The hill as it looks from outside, over every hollow in it. */
  outside(x: number, z: number): number { this.lower(x, z); const y = this.gy; this.gx = NaN; const h = this.within(x, z), over = h && !h.c.r.open ? h.floor + h.c.r.high + 1.2 : -1e9; return Math.max(y, over); }

  private gx = NaN; private gz = NaN; private gy = 0; private gw = 0; private groad = false;
  private make(x: number, z: number): void {
    if (x === this.gx && z === this.gz) return; const h = this.within(x, z), near = this.settled ? this.around(x, z).relics : undefined; this.lower(x, z);
    if (near) for (const q of near) { const d = Math.hypot(x - q.x, z - q.z); if (q.kind !== 'sunken' && q.kind !== 'cave' && d < q.r + 30 && this.gy > this.gw) this.gy = lerp(q.y, this.gy, smooth(q.r, q.r + 30, d)); }
    if (h && h.floor < this.gy) { this.gy = h.o <= 0 ? h.floor : lerp(h.floor, this.gy, smooth(0, 1.4, h.o)); this.groad = false; if (this.gw > this.gy) this.gw = -99; }
    this.gx = x; this.gz = z;
  }
  /** Ground and water surface together, for they shape each other, before anything was built or dug. */
  private lower(x: number, z: number): void {
    let y = this.raw(x, z), water = 0, road = false, off = 1e9; const a = this.around(x, z);
    if (y > -3 && (a.reaches.length || a.pools.length)) {
      const [bx, bz] = this.bend(x, z), marsh = this.climate(x, z).marsh;
      // Every water nearby has its say, the nearer the more. At its own bank it decides alone, so no step is left between two waters of different height.
      let sum = 0, bank = 0, rest = 0, odds = 0, mix = 0, best = 1e9, half = 0, along = 0, wide = 0, r: Reach | undefined, lake = 1e9, deep = 0;
      for (const q of a.reaches) {
        const [d, t] = span(q, bx, bz), h = lerp(q.wa, q.wb, t), o = d - h, valley = 46 + h * 6 + marsh * 70; if (o >= valley) continue;
        const v = 1 - smooth(5, valley, o), k = v / (1.0005 - v), level = lerp(q.la, q.lb, t); sum += k; rest += k * level; odds += k * level * level; bank += k * (level + 0.75 + clamp(o, 0, 30) * 0.03); mix = Math.max(mix, v); if (o < best) { best = o; half = h; along = t; wide = valley; r = q; }
      }
      for (const p of a.pools) {
        const dx = bx - p.x, dz = bz - p.z, d = Math.hypot(dx, dz); if (d > p.r * 1.35 + 110) continue; const g = Math.atan2(dx, dz), rr = p.r * (0.74 + 0.5 * this.noise(p.s + Math.cos(g) * 1.7, p.s + Math.sin(g) * 1.7, 97)), o = d - rr; if (o >= 90) continue;
        const v = 1 - smooth(2, 90, o), k = v / (1.0005 - v); sum += k; rest += k * p.level; odds += k * p.level * p.level; bank += k * (p.level + 0.02 * Math.max(o, 0)); mix = Math.max(mix, v); if (o < lake) { lake = o; deep = rr; }
      }
      if (sum > 0) {
        const level = rest / sum; let ground = bank / sum; off = Math.max(0, Math.min(best, lake));
        // Swamp only lies where the waters round it are level with each other.
        const bog = marsh * (1 - smooth(wide * 0.38, wide * 0.58, best)) * (1 - smooth(0.25, 1, Math.sqrt(Math.max(0, odds / sum - level * level)))); if (bog > 0.05) ground += bog * 1.6 * (this.layers((x + this.ox) / 17, (z + this.oz) / 17, 95) - 0.62) * smooth(2, 9, best);
        y = lerp(y, ground, mix * smooth(-3, -2, y));
        if (r && best < 4.5) { const shallow = r.ford >= 0 && Math.abs(along - r.ford) * r.len < 7 ? 0.36 : 0.7 + half * 0.16; y = best < 0.6 ? Math.min(y, level - shallow * smooth(0.6, -Math.min(half, 4), best)) : lerp(Math.min(y, level), y, smooth(0.6, 4.5, best)); }
        if (lake < 0) y = Math.min(y, level - 3.7 * smooth(0, -deep * 0.5, lake));
        if (best < 5 || lake < 5 || bog > 0.05 && best < wide * 0.6) water = level;
        if (r?.road && off > 9 && off < 12.4 && (bx - r.ax) * (r.bz - r.az) > (bz - r.az) * (r.bx - r.ax) && this.noise((x + this.ox) / 21, (z + this.oz) / 21, 96) > 0.24) road = true;
      }
    }
    for (const h of a.homes) {
      // Beside water the ground stays as the water made it, and mountains draw back more slowly than hills.
      const d = Math.hypot(x - h.x, z - h.z), out = h.land === 'deep' ? 290 : 190, shy = smooth(2, 30, off); if (d < out) { y = lerp(y, h.level + (this.noise(x / 38, z / 38, 98) - 0.5) * 0.7, (1 - smooth(86, out - 10, d)) * shy); if (d < 120) road = false; }
      if (h.hill) { const o = Math.hypot(x - h.hill.x, z - h.hill.z); if (o < h.hill.r + 70) y = lerp(y, h.hill.y + (this.noise(x / 22, z / 22, 99) - 0.5) * 0.6, (1 - smooth(h.hill.r, h.hill.r + 66, o)) * shy); }
    }
    this.gx = NaN; this.gy = y; this.gw = water; this.groad = road && y > water + 0.3;
  }
  /** The hill before anything was dug into it. For whoever decides where to dig. */
  untouched(x: number, z: number): number { this.lower(x, z); return this.gy; }
  height(x: number, z: number): number { this.make(x, z); return this.gy; }
  /** Height of the water surface that belongs to this place, 0 for the sea. */
  water(x: number, z: number): number { this.make(x, z); return this.gw; }
  /** Remains of a way that somebody laid along the rivers long ago. */
  road(x: number, z: number): boolean { this.make(x, z); return this.groad; }
  slope(x: number, z: number): number { return Math.hypot(this.height(x + 1, z) - this.height(x - 1, z), this.height(x, z + 1) - this.height(x, z - 1)) / 2; }

  biome(x: number, z: number): Biome {
    const y = this.height(x, z), w = this.water(x, z); if (y < w) return 'sea'; if (y < 1.05 && w === 0) return 'shore'; return this.climateKind(x, z);
  }
  private climateKind(x: number, z: number): Biome {
    if (this.range(x, z) > 0.32) return 'mountain'; const c = this.climate(x, z); let best: Biome = 'meadow', n = c.meadow; for (const k of KINDS) if (c[k] > n) { n = c[k]; best = k; } return best;
  }
  /** Yearly mean in degrees. It falls with height. */
  warmth(x: number, z: number): number { return -6 + 32 * this.climate(x, z).warm - Math.max(0, this.height(x, z)) * 0.045; }
  /** Everything about one place. */
  spot(x: number, z: number): Spot {
    const height = this.height(x, z), water = this.water(x, z), biome = this.biome(x, z), c = this.climate(x, z), r = this.range(x, z), steep = this.slope(x, z), dry = height > water, u = x + this.ox, v = z + this.oz;
    const soil = dry ? clamp((c.meadow + c.wood * 0.75 + c.heath * 0.4 + c.marsh * 0.45 + c.pines * 0.3 + c.broken * 0.22 + c.glow * 0.5 + c.desert * 0.04 + c.ash * 0.15) * (1 - r) * (1 - smooth(0.25, 0.7, steep)), 0, 1) : 0;
    const stone = clamp(r + c.broken * 0.7 + c.ash * 0.6 + c.heath * 0.35 + smooth(0.5, 1.1, steep) + 0.1, 0, 1), wood = dry ? clamp((c.wood + c.pines * 0.85 + c.glow * 0.6 + c.marsh * 0.35 + c.meadow * 0.16 + c.heath * 0.12) * (1 - smooth(0.4, 0.8, r)), 0, 1) : 0;
    return { height, water, biome, soil, stone, wood, warmth: this.warmth(x, z), wet: c.wet, ...this.ore(u, v, r, c) };
  }
  private growing = new Map<string, Growth[]>();
  /** Everything that grows wild in one square of ground, before anybody has touched it. */
  plants(cx: number, cz: number): readonly Growth[] {
    const k = cx + ',' + cz, old = this.growing.get(k); if (old) return old; const out: Growth[] = [], n = 14, step = PLOT / n, great: [number, number][] = []; if (this.growing.size > 1500) this.growing.clear(); this.growing.set(k, out);
    const free = (x: number, z: number, y: number): boolean => {
      if (y < this.gw + 0.25 || this.groad) return false; if (Math.abs(this.untouched(x, z) - y) > 0.4 || this.roof(x, z) !== undefined) return false;
      for (const h of this.homes) { const d = Math.hypot(h.x - x, h.z - z); if (d < 98 || d < 260 && h.bay !== undefined && Math.cos(Math.atan2(x - h.x, h.z - z) - h.bay) > 0.95 || h.hill && Math.hypot(h.hill.x - x, h.hill.z - z) < h.hill.r + 6) return false; } return true;
    };
    const add = (i: number, x: number, z: number, y: number, kind: Growth['kind'], scale: number, form?: Growth['form']): void => { out.push({ id: 'w_' + cx + '_' + cz + '_' + i, kind, ...(form ? { form } : {}), x, y, z, yaw: this.draw(cx * 200 + i, cz, 161) * 6.283, scale }); };
    // Great old trees first. The young ones keep away from their feet.
    for (let i = 0; i < 9; i++) {
      const x = (cx + ((i % 3) + 0.15 + 0.7 * this.draw(cx * 9 + i, cz, 162)) / 3) * PLOT, z = (cz + (((i / 3) | 0) + 0.15 + 0.7 * this.draw(cx * 9 + i, cz, 163)) / 3) * PLOT, c = this.climate(x, z), v = this.draw(cx * 9 + i, cz, 164); if (v > c.wood * 0.62 + c.glow * 0.5 + c.meadow * 0.035) continue;
      const y = this.height(x, z); if (!free(x, z, y) || this.slope(x, z) > 0.6 || this.range(x, z) > 0.3) continue; great.push([x, z]); add(200 + i, x, z, y, 'birch', 1.7 + 1.1 * this.draw(cx * 9 + i, cz, 165), c.glow > 0.4 ? 'glow' : 'old');
    }
    const roomy = this.relics((cx + 0.5) * PLOT, (cz + 0.5) * PLOT, 90);
    for (let i = 0; i < n * n; i++) {
      const v = this.draw(cx * 200 + i, cz, 151); if (v > 0.8) continue; const x = cx * PLOT + ((i % n) + 0.1 + 0.8 * this.draw(cx * 200 + i, cz, 152)) * step, z = cz * PLOT + (((i / n) | 0) + 0.1 + 0.8 * this.draw(cx * 200 + i, cz, 153)) * step, c = this.climate(x, z), u = x + this.ox, w = z + this.oz;
      const grove = smooth(0.56, 0.7, this.noise(u / 95, w / 95, 155)), glade = smooth(0.24, 0.36, this.noise(u / 60, w / 60, 156)), r = this.range(x, z), t = this.draw(cx * 200 + i, cz, 154), s = 0.7 + 0.75 * this.draw(cx * 200 + i, cz, 157);
      const bare = c.broken + c.desert + c.ash, leaf = (c.wood * 0.46 + c.meadow * (0.012 + 0.4 * grove) + c.marsh * 0.07) * glade, pine = (c.pines * 0.5 + c.snow * (0.05 + 0.25 * grove) + c.heath * (0.02 + 0.14 * grove) + c.wood * 0.05) * glade + smooth(0.02, 0.25, r) * 0.2 * grove * (1 - bare), shade = bare * (c.broken * 0.012 + (c.broken * 0.075 + c.desert * 0.012) * grove), dead = c.ash * 0.1 + c.marsh * 0.04, glow = c.glow * 0.2, low = c.heath * 0.2 + c.wood * 0.07 + c.meadow * 0.035 + c.glow * 0.08 + c.broken * 0.09 + c.desert * 0.022 + c.pines * 0.05;
      let e = v; if (e > (leaf + pine + shade + dead + glow + low + 0.03) && v > 0.12) continue; const y = this.height(x, z); if (!free(x, z, y)) { if (y > this.gw + 0.02 && y < this.gw + 0.5 && t < 0.5 && !this.groad && this.water(x, z) > 0) add(i, x, z, y, 'reeds', s); continue; }
      const steep = this.slope(x, z), high = y > 95 + 40 * t; if (steep > 0.85 || great.some((q) => Math.hypot(q[0] - x, q[1] - z) < 4.5) || roomy.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 2)) continue;
      if (y < this.water(x, z) + 0.55 && t < 0.4 && this.water(x, z) > 0) { add(i, x, z, y, 'reeds', s); continue; } if (y < 1.2 && this.gw === 0) continue; if (high) { if (v < 0.02) add(i, x, z, y, 'bush', s * 0.6); continue; }
      if (e < leaf) { add(i, x, z, y, t < 0.8 ? 'birch' : 'pine', s); continue; } e -= leaf; if (e < pine) { add(i, x, z, y, 'pine', s * (c.pines > 0.5 ? 1.15 : 1), this.frost(x, z) + (t - 0.5) * 0.4 > 0.55 ? 'white' : undefined); continue; } e -= pine; if (e < shade) { add(i, x, z, y, 'birch', 0.55 + s * 0.45, 'old'); continue; } e -= shade; if (e < dead) { add(i, x, z, y, 'pine', s, 'dead'); continue; } e -= dead; if (e < glow) { add(i, x, z, y, 'birch', s, 'glow'); continue; } e -= glow;
      if (e < low) { if (c.snow > 0.05 && this.frost(x, z) > 0.5) continue; add(i, x, z, y, 'bush', s, c.desert + c.broken > 0.5 ? 'thorn' : c.glow > 0.5 ? 'glow' : undefined); continue; } e -= low; const good = c.meadow + c.wood + c.heath + c.pines * 0.6; if (e < 0.011 * good) add(i, x, z, y, 'berries', s); else if (e < 0.022 * good) add(i, x, z, y, 'herb', s); else if (e < 0.026 * c.meadow) add(i, x, z, y, 'flax', s);
    }
    return out;
  }
  private ore(u: number, v: number, r: number, c: Climate): { ore?: Ore } {
    const vein = (k: number, s: number, over: number): boolean => this.noise(u / s, v / s, k) * 0.7 + this.noise(u / 23, v / 23, k + 1) * 0.3 > over;
    if (r > 0.25) { if (vein(101, 260, 0.8)) return { ore: 'silver' }; if (vein(103, 190, 0.7)) return { ore: 'iron' }; if (vein(105, 200, 0.72)) return { ore: 'coal' }; if (vein(107, 220, 0.74)) return { ore: 'copper' }; if (vein(109, 300, 0.85)) return { ore: 'crystal' }; }
    if (c.broken > 0.4 && vein(111, 200, 0.7)) return { ore: 'copper' }; if (c.desert + c.broken > 0.5 && vein(113, 240, 0.74)) return { ore: 'salt' }; if (c.glow + c.ash > 0.5 && vein(115, 160, 0.72)) return { ore: 'crystal' }; if (c.meadow + c.marsh > 0.5 && vein(117, 180, 0.72)) return { ore: 'clay' }; return {};
  }

  /** Looks for homes round the middle of the map: right land, water, gentle ground, far enough from each other and hidden. */
  private settle(): Home[] {
    const want: { land: HomeLand; id: string; n: number }[] = [{ land: 'deep', id: 'deep', n: 1 }, { land: 'dry', id: 'dry', n: 1 }, { land: 'wood', id: 'wood', n: 1 }, { land: 'open', id: 'open', n: 2 }];
    const all: { land: HomeLand; x: number; z: number; v: number; level: number }[] = [], step = 190;
    for (let a = -26; a <= 26; a++) for (let b = -26; b <= 26; b++) {
      const x = a * step, z = b * step, e = this.inland(x, z); if (e < 170) continue; const c = this.climate(x, z), r = this.range(x, z), far = Math.hypot(x, z) / 5000;
      const fits: [HomeLand, number][] = [['open', (c.meadow + c.heath * 0.3) * (1 - r * 4)], ['wood', c.wood * (1 - r * 4)], ['dry', (c.broken + c.desert * 0.45) * (1 - r * 4)], ['deep', r > 0.05 && r < 0.4 ? 0.95 * smooth(0.45, 0.8, Math.max(...RING.map(([u, v]) => this.range(x + u * 260, z + v * 260)))) : 0]];
      for (const [land, f] of fits) {
        if (f < 0.42) continue; let lo = 1e9, hi = -1e9, wet = 0; for (const [u, v] of RING) { const y = this.height(x + u * 80, z + v * 80); lo = Math.min(lo, y); hi = Math.max(hi, y); if (y < this.water(x + u * 80, z + v * 80)) wet++; }
        if (wet || hi - lo > (land === 'deep' ? 60 : 26) || lo < 1.8) continue; const w = this.drink(x, z, 520); all.push({ land, x, z, level: (lo + hi) / 2, v: f - (hi - lo) / 60 - far * 1.1 + (w ? 0.5 - Math.hypot(w.x - x, w.z - z) / 1300 : 0) });
      }
    }
    all.sort((a, b) => b.v - a.v); const out: Home[] = [];
    for (const { land, id, n } of want) for (let k = 0; k < n; k++) {
      const apart = (q: { x: number; z: number }, d: number): boolean => out.every((h) => Math.hypot(h.x - q.x, h.z - q.z) > d); let c: (typeof all)[number] | undefined;
      for (const d of [1500, 1250, 1050]) { c = all.find((q) => q.land === land && apart(q, d) && out.every((h) => this.hidden(h, q)) && this.firm(q.x, q.z)) ?? all.find((q) => q.land === land && apart(q, d + 250) && this.firm(q.x, q.z)); if (c) break; }
      if (!c) continue; const home: Home = { id: id + (n > 1 ? k + 1 : ''), label: '', x: c.x, z: c.z, radius: 320, level: Math.round(c.level * 10) / 10, land }, w = this.drink(c.x, c.z, 900), s = this.landing(c.x, c.z);
      if (w) { home.water = w; home.bay = Math.atan2(w.x - c.x, -(w.z - c.z)); } if (s) home.shore = s; home.label = this.name(home); if (land === 'open') { const h = this.rise(home); if (h) home.hill = h; } out.push(home);
    }
    return out;
  }
  /** No brook runs through the ground of a home. One may pass between the eight points of the ring. */
  private firm(x: number, z: number): boolean { for (let a = -84; a <= 84; a += 6) for (let b = -84; b <= 84; b += 6) if (a * a + b * b <= 7056 && this.height(x + a, z + b) < this.water(x + a, z + b) + 0.1) return false; return true; }
  private hidden(a: { x: number; z: number; level: number }, b: { x: number; z: number; level: number }): boolean {
    const d = Math.hypot(b.x - a.x, b.z - a.z); if (d > 2600) return true; const ya = a.level + 3, yb = b.level + 9;
    for (let s = 90; s < d - 90; s += 30) { const t = s / d, x = lerp(a.x, b.x, t), z = lerp(a.z, b.z, t), c = this.climate(x, z); if (this.raw(x, z) + 14 * (c.wood + c.pines) > lerp(ya, yb, t)) return true; } return false;
  }
  private drink(x: number, z: number, most: number): { x: number; z: number } | undefined { for (let r = 95; r <= most; r += 35) for (let a = 0; a < 16; a++) { const px = x + Math.cos(a * 0.3927) * r, pz = z + Math.sin(a * 0.3927) * r, w = this.water(px, pz); if (this.height(px, pz) < w && (w > 0.02 || this.inland(px, pz) > 40)) return { x: Math.round(px), z: Math.round(pz) }; } return undefined; }
  private landing(x: number, z: number): { x: number; z: number } | undefined { for (let r = 100; r <= 1300; r += 45) for (let a = 0; a < 24; a++) { const px = x + Math.cos(a * 0.2618) * r, pz = z + Math.sin(a * 0.2618) * r; if (this.water(px, pz) === 0 && this.height(px, pz) < -1.2) return { x: Math.round(px), z: Math.round(pz) }; } return undefined; }
  private rise(h: Home): Home['hill'] {
    let best: Home['hill'], v = -1e9;
    for (let r = 165; r <= 250; r += 28) for (let a = 0; a < 20; a++) {
      const x = h.x + Math.cos(a * 0.314) * r, z = h.z + Math.sin(a * 0.314) * r; let lo = 1e9, hi = -1e9, wet = false;
      for (const [u, w] of RING) { const y = this.raw(x + u * 46, z + w * 46); lo = Math.min(lo, y); hi = Math.max(hi, y); if (this.height(x + u * 75, z + w * 75) < this.water(x + u * 75, z + w * 75)) wet = true; }
      if (wet) continue; const q = lo - h.level - (hi - lo) * 1.6 - r / 40; if (q > v) { v = q; best = { x: Math.round(x), z: Math.round(z), r: 47, y: Math.round(clamp((lo + hi) / 2, h.level + 7, h.level + 13) * 10) / 10 }; }
    }
    return best;
  }
  /** A plain name out of what one sees there. The same place always gets the same one. */
  /** How much of the ground lies under snow that never melts, 0 to 1. Its border is made of patches and not of a line. */
  frost(x: number, z: number): number {
    const c = this.climate(x, z), f = Math.max(c.snow, smooth(-0.5, -6.5, this.warmth(x, z))) * (1 - c.ash); if (f < 0.02) return 0;
    return smooth(0.3, 0.86, f + (this.noise(x / 26, z / 26, 504) * 0.45 + this.noise(x / 9, z / 9, 506) * 0.33 + this.noise(x / 3.3, z / 3.3, 507) * 0.22 - 0.5) * (0.12 + 4 * f * (1 - f)));
  }
  /** For a map: how much of a mountain a place is, 0 to 1. */
  rock(x: number, z: number): number { return this.range(x, z); }
  /** For a map: the rivers in a square, as straight stretches with their width. */
  rivers(x: number, z: number, size: number): { ax: number; az: number; bx: number; bz: number; w: number }[] {
    const seen = new Set<string>(), out: { ax: number; az: number; bx: number; bz: number; w: number }[] = []; for (let a = x; a < x + size + CELL; a += CELL) for (let b = z; b < z + size + CELL; b += CELL) for (const r of this.around(a, b).reaches) { const k = Math.round(r.ax) + ',' + Math.round(r.az) + ',' + Math.round(r.bx); if (seen.has(k)) continue; seen.add(k); out.push({ ax: r.ax, az: r.az, bx: r.bx, bz: r.bz, w: (r.wa + r.wb) / 2 }); } return out;
  }
  private offers = new Map<number, Home | null>();
  /** The best spot to live at in one square of 640 metres: dry and fairly level ground, with fresh water close by. Nothing where the square has none, or where a first home or a relic lies near. */
  place(i: number, j: number): Home | undefined {
    const k = (i + 3e6) * 6e6 + j + 3e6, old = this.offers.get(k); if (old !== undefined) return old ?? undefined; let best: Home | null = null, top = 0.35;
    for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) {
      const x = Math.round((i + (a + 0.5) / 6) * SQUARE), z = Math.round((j + (b + 0.5) / 6) * SQUARE); if (this.inland(x, z) < 60 || this.homes.some((h) => Math.hypot(h.x - x, h.z - z) < 760)) continue;
      let lo = 1e9, hi = -1e9, wet = false; for (const [u, v] of RING) { const px = x + u * 44, pz = z + v * 44, y = this.height(px, pz); lo = Math.min(lo, y); hi = Math.max(hi, y); if (y < this.water(px, pz) + 0.3) { wet = true; break; } } if (wet || lo < 1.8 || hi - lo > 13) continue;
      const w = this.drink(x, z, 200); if (!w || this.water(w.x, w.z) < 0.02 || this.relics(x, z, 130).length) continue; const s = this.spot(x, z), v = s.soil * 0.7 + s.wood * 0.5 + s.stone * 0.15 - (hi - lo) / 45 - Math.hypot(w.x - x, w.z - z) / 700 + (s.warmth < 1 ? -0.4 : 0); if (v < top) continue; top = v;
      const c = this.climate(x, z), land: HomeLand = this.range(x, z) > 0.12 || c.snow > 0.4 ? 'deep' : c.broken + c.desert + c.ash > 0.45 ? 'dry' : c.wood + c.pines + c.glow > 0.45 ? 'wood' : 'open'; best = { id: 'place_' + i + '_' + j, label: '', x, z, radius: 170, level: Math.round((lo + hi) * 5) / 10, land, water: w, bay: Math.atan2(w.x - x, -(w.z - z)) }; best.label = this.name(best);
    }
    if (this.offers.size > 4000) this.offers.clear(); this.offers.set(k, best); return best ?? undefined;
  }
  private name(h: Home): string { const [a, b] = NAMES[h.land]; return a[Math.floor(this.draw(h.x, h.z, 121) * a.length)]! + b[Math.floor(this.draw(h.x, h.z, 122) * b.length)]!; }
}
const NAMES: Record<HomeLand, readonly [readonly string[], readonly string[]]> = {
  open: [['Broad', 'Fair', 'Long', 'Green', 'Bright', 'Barley'], ['water', 'field', 'meadow', 'ford', 'hill']], wood: [['Leaf', 'High', 'Pale', 'Moss', 'Still', 'Elder'], ['wood', 'bough', 'glade', 'shade', 'mere']],
  deep: [['Under', 'Iron', 'Grey', 'Deep', 'Hammer', 'Stone'], ['fell', 'delve', 'hall', 'gate', 'crag']], dry: [['Red', 'Dust', 'Sun', 'Bone', 'Ember', 'Wind'], ['rock', 'table', 'reach', 'scar', 'gulch']],
};
const NONE: Climate = { warm: 0, wet: 0, meadow: 0, heath: 0, wood: 0, pines: 0, snow: 0, marsh: 0, desert: 0, broken: 0, ash: 0, glow: 0 };
const KINDS = ['heath', 'wood', 'pines', 'snow', 'marsh', 'desert', 'broken', 'ash', 'glow'] as const;
const RING: readonly (readonly [number, number])[] = [[0, 0], [1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7], [0.5, 0], [0, 0.5], [-0.5, 0], [0, -0.5]];
/** Distance to a reach and how far along it. */
function span(r: Reach, x: number, z: number): [number, number] { const dx = r.bx - r.ax, dz = r.bz - r.az, t = clamp(((x - r.ax) * dx + (z - r.az) * dz) / (dx * dx + dz * dz), 0, 1); return [Math.hypot(r.ax + dx * t - x, r.az + dz * t - z), t]; }

/** The first halls of a home in the mountains: an open way to the rock, a great hall behind it and chambers on both sides. */
digs((at, land) => {
  if (!('land' in at) || at.land !== 'deep') return []; let best = 0, a = 0; for (let k = 0; k < 32; k++) { const g = k * 0.19635; let s = 0; for (const r of [170, 215, 260]) s += Math.min(land.untouched(at.x + Math.sin(g) * r, at.z - Math.cos(g) * r) - at.level, 60); if (s > best) { best = s; a = g; } }
  const p = (s: number, t: number): { x: number; z: number } => ({ x: at.x + Math.sin(a) * s + Math.cos(a) * t, z: at.z - Math.cos(a) * s + Math.sin(a) * t }); let gate = 100; while (gate < 330 && land.untouched(p(gate, 0).x, p(gate, 0).z) < at.level + 11) gate += 4; const f = at.level;
  const room = (s: number, t: number, w: number, d: number, high: number, more?: Partial<Room>): Room => ({ ...p(s, t), w, d, yaw: a, floor: f, high, ...more });
  return [room((gate + 84) / 2, 0, 9, gate - 84 + 2, 0, { open: true }), room(gate + 9, 0, 6.5, 22, 6), room(gate + 42, 0, 30, 48, 15), room(gate + 30, -22, 18, 5, 4.5), room(gate + 30, -38, 16, 18, 7), room(gate + 30, 22, 18, 5, 4.5), room(gate + 30, 38, 16, 18, 7), room(gate + 54, 21, 16, 5, 4.5), room(gate + 54, 35, 14, 16, 6), room(gate + 54, -21, 16, 5, 4.5), room(gate + 54, -35, 14, 16, 6)];
});

const made = new Map<string, Wide>();
/** The land of a seed. Asking again gives the same one, with all it has worked out so far. */
export function wide(seed: string): Wide { if (!KEYED.test(seed)) seed = landKey(seed); let w = made.get(seed); if (!w) { w = new Wide(seed); if (made.size > 3) made.clear(); made.set(seed, w); } return w; }
export const homes = (seed: string): Home[] => wide(seed).homes;
