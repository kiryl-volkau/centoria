// What lies under the ground: every deep is made from the seed, one level after the other. Pure, so that server and page draw the same rooms.
// A level lies as a patch of its own far out in the sea, for the land has one height at every point and cannot have rooms below rooms.
import { MID } from './beyond.ts';
import type { DugLook } from './delve.ts';
export type Was = 'cave' | 'city' | 'school' | 'works' | 'temple' | 'tomb' | 'watch' | 'store' | 'camp' | 'harbour';
export type Fell = 'fire' | 'water' | 'quake' | 'sickness' | 'sealed' | 'left';
/** What a deep is made from. far runs from 0 beside the first homes to 1 far from everybody. */
export interface DeepPlan { /** Which way of making it was made by, see MAKERS. */ v: number; id: string; /** A word of its own for every deep, never the seed of the world. */ seed: string; was: Was; fell: Fell; deep: number; far: number }
export type GateHow = 'open' | 'door' | 'stuck' | 'rubble' | 'bars' | 'levers' | 'weight' | 'lights' | 'word' | 'key' | 'false';
/** A way into a room. (x, z) is its middle, yaw looks out of the room. */
export interface Gate { id: string; room: number; x: number; z: number; yaw: number; w: number; how: GateHow; /** What opens it: marks in their order, a load in kilograms, how many lights, a word, or the spot where the key lies. */ rule?: { marks?: string[]; order?: number[]; load?: number; lights?: number; word?: string; key?: string }; /** Hours of work to clear it. */ hours?: number }
export interface Chamber { id: number; use: string; x: number; z: number; w: number; d: number; shape: 'square' | 'round' | 'cave'; floor: number; high: number; /** Steps from the stair by which one comes. */ steps: number; pool?: boolean; drowned?: boolean; sealed?: boolean; lair?: boolean }
export type PropKind = 'pillar' | 'table' | 'shelf' | 'tomb' | 'niche' | 'engine' | 'wheel' | 'pipe' | 'tank' | 'statue' | 'altar' | 'bench' | 'bunk' | 'rack' | 'barrel' | 'crate' | 'cart' | 'prop' | 'rubble' | 'stalagmite' | 'stalactite' | 'mushroom' | 'crystal' | 'bones' | 'web' | 'roots' | 'brazier' | 'orrery' | 'cage' | 'urn' | 'hearth' | 'glyph';
export interface Prop { kind: PropKind; x: number; z: number; y: number; yaw: number; size: number; /** Stands in the way. */ solid?: boolean }
export interface OldLight { x: number; y: number; z: number; kind: 'crystal' | 'fungus' | 'lamp' | 'water' | 'ember'; power: number; color: [number, number, number] }
export interface Trap { id: string; x: number; z: number; what: 'darts' | 'slab' | 'pit' | 'dust' | 'alarm'; /** What a careful eye finds. */ sign: string }
export interface Spot { key: string; room: number; x: number; y: number; z: number; how: 'open' | 'chest' | 'hidden' | 'sealed' | 'drowned' | 'buried'; depth: number }
export interface Stair { x: number; z: number; y: number; yaw: number; /** Where one steps out. */ foot: [number, number] }
export interface Level { plan: DeepPlan; n: number; key: string; rooms: Chamber[]; gates: Gate[]; props: Prop[]; lights: OldLight[]; traps: Trap[]; spots: Spot[]; up: Stair; down?: Stair; /** A hole to the level below. */ shaft?: { x: number; z: number; room: number }; /** Where somebody lands who comes by the hole above. */ landing: { x: number; z: number; room: number }; danger: number;
  /** 0 rock, 1 floor, 2 something solid on the floor, 16 and up a gate. */ cells: Uint8Array; floor: Float32Array; roof: Float32Array; /** Room of each cell, -1 for a passage or rock. */ of: Int16Array; /** Only on a level that people dug themselves, see delve.ts. */ dug?: DugLook }

export const SIDE = 128, CELLS = 256, GRAIN = SIDE / CELLS;
const HALF = SIDE / 2, REACH = 50, COARSE = 100;
const hashOf = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^ (h >>> 16)) >>> 0; };
/** A row of draws that belongs to a word. */
export const draws = (word: string): (() => number) => { let a = hashOf(word); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v), lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const cellOf = (v: number): number => Math.floor((v + HALF) / GRAIN), mid = (i: number): number => (i + 0.5) * GRAIN - HALF;
const SIDES: readonly [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
/** The turn that looks along a direction, -z before turning. */
const facing = (dx: number, dz: number): number => Math.atan2(-dx, -dz);

interface Style { rooms: [number, number]; size: [number, number]; high: [number, number]; way: [number, number]; loops: number; shapes: [square: number, round: number, cave: number]; uses: string[]; best: string; light: OldLight['kind'][] }
const STYLES: Record<Was, Style> = {
  cave: { rooms: [8, 13], size: [8, 21], high: [3.2, 8], way: [1.5, 3], loops: 0.4, shapes: [0, 0, 1], uses: ['cavern', 'grotto', 'den', 'pool', 'dripstones', 'mushroom bed'], best: 'heart', light: ['fungus', 'crystal', 'water'] },
  city: { rooms: [10, 15], size: [7, 18], high: [3, 6], way: [2, 3.5], loops: 0.6, shapes: [0.85, 0.15, 0], uses: ['cellar', 'hall', 'bath', 'kitchen', 'workshop', 'dwelling', 'store'], best: 'council', light: ['lamp', 'fungus'] },
  school: { rooms: [9, 13], size: [7, 17], high: [3, 6.5], way: [1.8, 2.4], loops: 0.35, shapes: [0.7, 0.3, 0], uses: ['classroom', 'library', 'dormitory', 'refectory', 'cell', 'practice hall', 'store'], best: 'archive', light: ['lamp', 'crystal'] },
  works: { rooms: [8, 12], size: [8, 22], high: [4, 9], way: [2, 3], loops: 0.45, shapes: [0.9, 0.1, 0], uses: ['machine hall', 'boiler room', 'workshop', 'store', 'gauge room', 'tank', 'office'], best: 'core', light: ['lamp', 'ember'] },
  temple: { rooms: [8, 12], size: [7, 20], high: [4, 9], way: [1.8, 2.6], loops: 0.25, shapes: [0.55, 0.45, 0], uses: ['nave', 'chapel', 'crypt', 'cell', 'bath', 'vestry'], best: 'sanctum', light: ['lamp', 'water'] },
  tomb: { rooms: [7, 12], size: [6, 16], high: [2.6, 5.5], way: [1.5, 2], loops: 0.18, shapes: [0.8, 0.2, 0], uses: ['niche gallery', 'antechamber', 'offering room', 'burial room', 'false tomb'], best: 'burial chamber', light: ['ember', 'crystal'] },
  watch: { rooms: [8, 12], size: [6, 15], high: [2.7, 5], way: [1.6, 2.4], loops: 0.35, shapes: [0.95, 0.05, 0], uses: ['guard room', 'armoury', 'prison', 'cistern', 'bunk room', 'store'], best: 'strongroom', light: ['ember', 'lamp'] },
  store: { rooms: [8, 13], size: [7, 18], high: [3, 5.5], way: [2, 3], loops: 0.5, shapes: [0.9, 0.1, 0], uses: ['store', 'granary', 'cistern', 'cellar', 'counting room'], best: 'vault', light: ['lamp', 'fungus'] },
  camp: { rooms: [8, 14], size: [6, 15], high: [2.4, 4.5], way: [1.5, 2.2], loops: 0.5, shapes: [0.2, 0, 0.8], uses: ['working face', 'store', 'bunk room', 'cavern', 'cistern'], best: 'deep vein', light: ['crystal', 'fungus'] },
  harbour: { rooms: [8, 12], size: [7, 20], high: [3.4, 7], way: [2, 3.2], loops: 0.5, shapes: [0.85, 0.15, 0], uses: ['store', 'dock', 'cistern', 'workshop', 'counting room', 'cellar'], best: 'vault', light: ['water', 'lamp', 'fungus'] },
};
const GLOW: Record<OldLight['kind'], [number, number, number][]> = { crystal: [[0.45, 0.72, 1], [0.72, 0.5, 1], [0.5, 1, 0.82]], fungus: [[0.35, 0.95, 0.62], [0.42, 0.78, 1]], lamp: [[1, 0.82, 0.5], [0.75, 0.92, 1]], water: [[0.3, 0.8, 0.85]], ember: [[1, 0.42, 0.16]] };
const MARKS = ['sun', 'moon', 'star', 'wave', 'tree', 'hand', 'bird', 'flame', 'key', 'eye'], WORDS = ['ashar', 'velune', 'oremi', 'tharn', 'silae', 'doruun', 'ishka', 'merrow', 'caldeth', 'nuvia', 'orrin', 'zefal'];

/** Every way of making levels that a world was ever founded with. A world keeps its number for good, so nothing in it moves while the code goes on. Once a world lives with a number, whatever changes a wall, a floor, a gate, a spot or a trap gets a new number beside it; the looks are free. ops/deepprint.ts tells whether a number still gives the same. */
const MAKERS: Record<number, (plan: DeepPlan, n: number) => Level> = { 1: first };
export const NEWEST = 1, KNOWN = Object.keys(MAKERS).map(Number);
/** One level, from nothing but its plan. n counts from 0 at the top. */
export function makeLevel(plan: DeepPlan, n: number): Level { const make = MAKERS[plan.v]; if (!make) throw new Error('Nobody here knows way ' + plan.v + ' of making what lies under the ground.'); return make(plan, n); }
/** The open land is parted into squares of this many metres, and each may hide one thing. */
export const PLOT = 72; export type Hid = 'cache' | 'grave' | 'message' | 'chest' | 'plant' | 'odd'; export interface Hidden { key: string; what: Hid; x: number; z: number; luck: number }
/** What a square of land hides, always the same. Most hide nothing. */
export function hiddenIn(v: number, seed: string, i: number, j: number): Hidden | undefined { const make = HIDERS[v]; if (!make) throw new Error('Nobody here knows way ' + v + ' of hiding things.'); return make(seed, i, j); }
const HIDERS: Record<number, (seed: string, i: number, j: number) => Hidden | undefined> = { 1: (seed, i, j) => {
  const r = draws([seed, 'hid', i, j].join('|')); if (r() > 0.3) return undefined; const v = r(), x = (i + 0.15 + 0.7 * r()) * PLOT, z = (j + 0.15 + 0.7 * r()) * PLOT; return { key: i + '.' + j, what: v < 0.3 ? 'cache' : v < 0.46 ? 'grave' : v < 0.62 ? 'message' : v < 0.76 ? 'chest' : v < 0.9 ? 'plant' : 'odd', x, z, luck: r() };
} };
function first(plan: DeepPlan, n: number): Level {
  for (let t = 0; ; t++) { const l = attempt(plan, n, t); if (l && (t > 24 || solve(l).whole)) return l; if (t > 60) throw new Error('No level fits ' + plan.id); }
}
function attempt(plan: DeepPlan, n: number, turn: number): Level | undefined {
  const r = draws([plan.seed, plan.id, plan.was, n, turn].join('|')), pick = <T,>(l: readonly T[]): T => l[Math.floor(r() * l.length)]!, span = (a: readonly [number, number]): number => lerp(a[0], a[1], r());
  // Deeper down, what people built breaks into what was there before them.
  const wild = plan.was !== 'cave' && n > 0 && r() < 0.16 + n * 0.12, s = STYLES[wild ? 'cave' : plan.was], last = n >= plan.deep - 1, danger = clamp(0.12 + 0.62 * ((n + 0.6) / Math.max(3, plan.deep)) + 0.3 * plan.far, 0, 1);
  const cells = new Uint8Array(CELLS * CELLS), floor = new Float32Array(CELLS * CELLS), roof = new Float32Array(CELLS * CELLS), of = new Int16Array(CELLS * CELLS).fill(-1), base = 2.4 + r() * 0.8, sunk = plan.fell === 'water' || plan.was === 'harbour';

  // ------------------------------------------------ rooms
  const rooms: Chamber[] = [], want = Math.round(span(s.rooms) + Math.min(3, n)), centre: [number, number] = [(r() - 0.5) * 24, (r() - 0.5) * 24];
  for (let i = 0; i < 700 && rooms.length < want; i++) {
    const big = r() ** 1.7, w = Math.round(lerp(s.size[0], s.size[1], big) * 2) / 2, d = Math.round(clamp(w * (0.6 + r() * 0.75), s.size[0], s.size[1]) * 2) / 2, q = r(), shape: Chamber['shape'] = q < s.shapes[0] ? 'square' : q < s.shapes[0] + s.shapes[1] ? 'round' : 'cave';
    const near = rooms.length ? pick(rooms) : undefined, a = r() * 6.283, reach = near ? (Math.max(near.w, near.d) + Math.max(w, d)) / 2 + 7 + r() * 9 : 0, x = Math.round((near ? near.x : centre[0]) + Math.sin(a) * reach), z = Math.round((near ? near.z : centre[1]) + Math.cos(a) * reach);
    const wide = shape === 'round' ? Math.min(w, d) : w, deep = shape === 'round' ? Math.min(w, d) : d; if (Math.abs(x) + wide / 2 > REACH - 5 || Math.abs(z) + deep / 2 > REACH - 5) continue;
    if (rooms.some((o) => Math.abs(o.x - x) < (o.w + wide) / 2 + 6.5 && Math.abs(o.z - z) < (o.d + deep) / 2 + 6.5)) continue;
    rooms.push({ id: rooms.length, use: pick(s.uses), x, z, w: wide, d: deep, shape, floor: base + Math.round((r() - 0.5) * 4) * 0.45, high: Math.max(2.5, span(s.high) * (0.7 + 0.5 * big)), steps: 0 });
  }
  if (rooms.length < Math.max(6, s.rooms[0] - 2)) return undefined;

  // ------------------------------------------------ who is joined with whom
  const far = (a: Chamber, b: Chamber): number => Math.hypot(a.x - b.x, a.z - b.z), joins: [number, number][] = [], inn = new Set([0]);
  while (inn.size < rooms.length) { let best: [number, number] | undefined, d = Infinity; for (const i of inn) for (const o of rooms) if (!inn.has(o.id)) { const q = far(rooms[i]!, o) * (0.8 + r() * 0.5); if (q < d) { d = q; best = [i, o.id]; } } joins.push(best!); inn.add(best![1]); }
  for (const a of rooms) for (const b of rooms) if (a.id < b.id && far(a, b) < 34 && !joins.some(([x, y]) => x === a.id && y === b.id || x === b.id && y === a.id) && r() < s.loops * 0.45) joins.push([a.id, b.id]);
  const nextTo = (i: number): number[] => joins.flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : [])), walk = (from: number): number[] => { const d = rooms.map(() => -1), q = [from]; d[from] = 0; for (const i of q) for (const k of nextTo(i)) if (d[k]! < 0) { d[k] = d[i]! + 1; q.push(k); } return d; };
  // One comes in at one end and goes on at the other.
  const ends = walk(0), start = ends.indexOf(Math.max(...ends)), steps = walk(start); rooms.forEach((c, i) => { c.steps = steps[i]!; }); const order = rooms.map((c) => c.id).sort((a, b) => steps[b]! - steps[a]!), exit = last ? -1 : order[Math.floor(r() * Math.min(2, order.length - 2))]!, prize = order.find((i) => i !== exit && i !== start)!;
  rooms[start]!.use = n ? 'stair room' : 'forecourt'; if (exit >= 0) rooms[exit]!.use = 'stairhead'; rooms[prize]!.use = s.best; const dead = rooms.filter((c) => nextTo(c.id).length === 1 && c.id !== start && c.id !== exit);
  for (const c of rooms) { const room = Math.min(c.w, c.d) >= 13; if (room && c.id !== start && c.id !== exit && (['pool', 'bath', 'cistern', 'tank', 'dock'].includes(c.use) || sunk && r() < 0.35)) { c.pool = true; c.floor = Math.min(c.floor, 1.7); } else if (sunk && c.id !== start && c.id !== exit && c.id !== prize && r() < 0.3) { c.drowned = true; c.floor = -1.25; } }

  // ------------------------------------------------ carving
  const noise = (k: number): number => { let v = 0; for (let i = 1; i < 4; i++) v += Math.sin(k * (i + 1) + ripple[i]!) / i; return v / 1.8; }, ripple = [r() * 9, r() * 9, r() * 9, r() * 9];
  const cut = (i: number, j: number, room: number, y: number, high: number): void => { if (i < 3 || j < 3 || i > CELLS - 4 || j > CELLS - 4) return; const c = j * CELLS + i; if (cells[c] && (room < 0 || of[c]! >= 0)) return; cells[c] = 1; of[c] = room; floor[c] = y; roof[c] = high; };
  const POOL = -1.7, depthAt = (c: Chamber, x: number, z: number): number => { const e = c.shape === 'square' ? Math.min(c.w / 2 - Math.abs(x - c.x), c.d / 2 - Math.abs(z - c.z)) : Math.min(c.w, c.d) / 2 * (1 - Math.hypot((x - c.x) / (c.w / 2), (z - c.z) / (c.d / 2))); return c.pool ? lerp(c.floor, POOL, smooth(1.3, 1.3 + (c.floor - POOL) * 1.35, e)) : c.floor; };
  for (const c of rooms) for (let j = cellOf(c.z - c.d / 2); j <= cellOf(c.z + c.d / 2); j++) for (let i = cellOf(c.x - c.w / 2); i <= cellOf(c.x + c.w / 2); i++) {
    const x = mid(i) - c.x, z = mid(j) - c.z, k = Math.hypot(x / (c.w / 2), z / (c.d / 2)), edge = c.shape === 'cave' ? 0.86 + 0.14 * noise(Math.atan2(z, x) + c.id * 1.7) : 1; if (c.shape === 'square' ? Math.abs(x) >= c.w / 2 || Math.abs(z) >= c.d / 2 : k >= edge) continue;
    const y = depthAt(c, mid(i), mid(j)); cut(i, j, c.id, y, c.floor + c.high * (c.shape === 'square' ? 1 : 0.6 + 0.4 * Math.sqrt(Math.max(0, 1 - (k / edge) ** 2))));
  }
  const gates: Gate[] = [], used = new Map<number, number[]>(), sideTo = (a: Chamber, b: Chamber, not: number[]): number => { let best = 0, v = -Infinity; SIDES.forEach(([x, z], i) => { const q = (x * (b.x - a.x) + z * (b.z - a.z)) / far(a, b) - (not.includes(i) ? 5 : 0); if (q > v) { v = q; best = i; } }); return best; };
  const stairSide = (c: Chamber, free: boolean): number => { const list = [0, 1, 2, 3].map((i) => ({ i, v: nextTo(c.id).reduce((m, k) => Math.max(m, (SIDES[i]![0] * (rooms[k]!.x - c.x) + SIDES[i]![1] * (rooms[k]!.z - c.z)) / far(c, rooms[k]!)), -1) })).sort((a, b) => a.v - b.v); return list[free ? 0 : 1]!.i; };
  const kept = new Map<number, number>([[start, stairSide(rooms[start]!, true)]]); if (exit >= 0) kept.set(exit, stairSide(rooms[exit]!, true));
  const blocked = new Uint8Array(COARSE * COARSE), at = (v: number): number => clamp(Math.floor(v + COARSE / 2), 0, COARSE - 1);
  for (const c of rooms) for (let j = at(c.z - c.d / 2 - 2); j <= at(c.z + c.d / 2 + 2); j++) for (let i = at(c.x - c.w / 2 - 2); i <= at(c.x + c.w / 2 + 2); i++) blocked[j * COARSE + i] = 1;
  const taken = new Map<string, [number, number]>(), grit = new Float32Array(COARSE * COARSE); for (let i = 0; i < grit.length; i++) grit[i] = r();
  /** A way out of one side of a room, straight for three and a half metres. Rooms share a side only a few metres apart. */
  const mouth = (c: Chamber, side: number): { x: number; z: number; ox: number; oz: number; i: number } | undefined => {
    const [ox, oz] = SIDES[side]!, wide = (ox ? c.d : c.w) / 2 - 1.6, others = [...taken].filter(([k]) => k.startsWith(c.id + '.' + side + '.')).map(([, v]) => (ox ? v[1] : v[0]));
    for (let t = 0; t < 9; t++) { const o = c.shape === 'square' ? Math.round((r() - 0.5) * 2 * wide * 0.8) : 0, p = (ox ? c.z : c.x) + o; if (others.some((v) => Math.abs(v - p) < 3.6)) continue; const x = ox ? c.x + ox * c.w / 2 : p, z = oz ? c.z + oz * c.d / 2 : p; taken.set([c.id, side, t].join('.'), [x, z]); return { x, z, ox, oz, i: gates.length }; } return undefined;
  };
  const joined: [number, number][] = [];
  for (const [a, b] of joins) {
    const A = rooms[a]!, B = rooms[b]!, ma = mouth(A, sideTo(A, B, kept.has(a) ? [kept.get(a)!] : [])), mb = ma && mouth(B, sideTo(B, A, kept.has(b) ? [kept.get(b)!] : [])); if (!ma || !mb) continue;
    const w = Math.round(span(s.way) * 2) / 2, high = Math.min(3.6, 2.3 + w * 0.35), way = thread(blocked, grit, [at(ma.x + ma.ox * 3.6), at(ma.z + ma.oz * 3.6)], [at(mb.x + mb.ox * 3.6), at(mb.z + mb.oz * 3.6)], s.shapes[2] > 0.5 ? 3 : 0.25); if (!way) continue;
    const line: [number, number][] = [[ma.x + ma.ox * 3.5, ma.z + ma.oz * 3.5], ...way.map(([i, j]): [number, number] => [i - COARSE / 2 + 0.5, j - COARSE / 2 + 0.5]), [mb.x + mb.ox * 3.5, mb.z + mb.oz * 3.5]];
    const brush = (x: number, z: number, q: number): void => { for (let j = cellOf(z - q); j <= cellOf(z + q); j++) for (let i = cellOf(x - q); i <= cellOf(x + q); i++) if (Math.max(Math.abs(mid(i) - x), Math.abs(mid(j) - z)) <= q + 0.01) { const y = clamp(at(mid(j)), 0, COARSE - 1) * COARSE + at(mid(i)); if (!blocked[y]) cut(i, j, -1, NaN, high); } };
    for (let i = 1; i < line.length; i++) { const [px, pz] = line[i - 1]!, [qx, qz] = line[i]!, m = Math.ceil(Math.hypot(qx - px, qz - pz) / 0.4) + 1; for (let k = 0; k <= m; k++) brush(lerp(px, qx, k / m), lerp(pz, qz, k / m), w / 2 * (s.shapes[2] > 0.5 ? 0.85 + 0.45 * grit[(i * 7 + k) % grit.length]! : 1)); }
    // The mouths themselves are straight, so that a door fits.
    for (const [m, c] of [[ma, A], [mb, B]] as const) {
      const g = Math.min(w, 2); for (let k = c.shape === 'square' ? -0.6 : -Math.min(c.w, c.d) / 2; k <= 4; k += 0.25) for (let o = -g / 2 + 0.25; o <= g / 2 - 0.2; o += 0.25) cut(cellOf(m.x + m.ox * k + m.oz * o), cellOf(m.z + m.oz * k + m.ox * o), -1, NaN, high);
      const id = n + '.g' + gates.length; gates.push({ id, room: c.id, x: m.x + m.ox * 1.25, z: m.z + m.oz * 1.25, yaw: facing(m.ox, m.oz), w: g, how: 'open' }); used.set(c.id, [...(used.get(c.id) ?? []), gates.length - 1]);
    }
    joined.push([a, b]);
  }
  // A room nobody could be led to is left out as solid rock.
  if (rooms.some((c) => !used.has(c.id)) || joined.length < rooms.length - 1) return undefined;
  const stairs = (c: Chamber, side: number, down: boolean): Stair => {
    const [ox, oz] = SIDES[side]!, x = c.x + ox * c.w / 2, z = c.z + oz * c.d / 2; for (let k = c.shape === 'square' ? -0.5 : -Math.min(c.w, c.d) / 4; k <= 3.4; k += 0.25) for (let o = -0.9; o <= 0.9; o += 0.25) cut(cellOf(x + ox * k + oz * o), cellOf(z + oz * k + ox * o), c.id, c.floor + Math.max(0, k) * (down ? -0.42 : 0.42), c.floor + 3.1 + Math.max(0, k) * (down ? -0.3 : 0.42));
    return { x: x + ox * 2.8, z: z + oz * 2.8, y: c.floor + (down ? -1.18 : 1.18), yaw: facing(ox, oz), foot: [x - ox * 1.2, z - oz * 1.2] };
  };
  const up = stairs(rooms[start]!, kept.get(start)!, false), down = exit >= 0 ? stairs(rooms[exit]!, kept.get(exit)!, true) : undefined;
  // Passages rise and fall evenly between the rooms they join.
  const paths: number[] = []; for (let c = 0; c < cells.length; c++) if (cells[c] && Number.isNaN(floor[c]!)) paths.push(c);
  { const wait = new Float32Array(cells.length).fill(Infinity), q: number[] = []; for (let c = 0; c < cells.length; c++) if (cells[c] && !Number.isNaN(floor[c]!)) { wait[c] = 0; q.push(c); } for (const c of q) for (const o of [1, -1, CELLS, -CELLS]) if (cells[c + o] && wait[c + o] === Infinity) { wait[c + o] = wait[c]! + 1; floor[c + o] = floor[c]!; q.push(c + o); } }
  for (let t = 0; t < 420; t++) for (const c of t % 2 ? paths : [...paths].reverse()) { let v = 0, m = 0; for (const o of [1, -1, CELLS, -CELLS]) if (cells[c + o]) { v += floor[c + o]!; m++; } if (m) floor[c] = floor[c]! + (v / m - floor[c]!) * (t < 380 ? 1.7 : 1); }
  for (const c of paths) roof[c] = floor[c]! + roof[c]!;
  // Rock takes the height of the floor beside it, so that no edge reads as a slope.
  { const q: number[] = [], seen = new Uint8Array(cells.length); for (let c = 0; c < cells.length; c++) if (cells[c]) { seen[c] = 1; q.push(c); } for (const c of q) { const i = c % CELLS; for (const o of [1, -1, CELLS, -CELLS]) { const k = c + o; if (k < 0 || k >= cells.length || seen[k] || o === 1 && i === CELLS - 1 || o === -1 && i === 0) continue; seen[k] = 1; floor[k] = floor[c]!; roof[k] = roof[c]!; q.push(k); } } }

  // ------------------------------------------------ doors and what opens them
  const spots: Spot[] = [], traps: Trap[] = [], props: Prop[] = [], lights: OldLight[] = [], ground = (x: number, z: number): number => floor[cellOf(z) * CELLS + cellOf(x)]!;
  const inRoom = (c: Chamber, clear: number): [number, number] => { for (let t = 0; t < 40; t++) { const x = c.x + (r() - 0.5) * (c.w - clear * 2), z = c.z + (r() - 0.5) * (c.d - clear * 2), k = cellOf(z) * CELLS + cellOf(x); if (cells[k] === 1 && of[k] === c.id && floor[k]! > 0.4) return [x, z]; } return [c.x, c.z]; };
  const ruin = { fire: 0.12, water: 0.14, quake: 0.4, sickness: 0.05, sealed: 0.06, left: 0.12 }[plan.fell], natural = s.shapes[2] > 0.5;
  for (const c of rooms) {
    const list = used.get(c.id)!, leaf = list.length === 1 && c.id !== start, sealed = leaf && c.id !== exit && (c.id === prize ? r() < 0.75 : r() < 0.3);
    for (const i of list) {
      const g = gates[i]!, v = r(); g.how = c.id === start ? 'open' : v < ruin ? 'rubble' : natural ? 'open' : v < ruin + 0.34 ? 'door' : v < ruin + 0.46 ? 'stuck' : 'open'; if (g.how === 'rubble') g.hours = Math.round((0.5 + r() * 2.5) * (1 + danger) * 10) / 10;
      if (leaf && c.id === exit && !natural && r() < 0.4) g.how = 'levers';
      if (sealed) { c.sealed = true; const w = r(); g.how = natural ? 'false' : w < 0.22 ? 'false' : w < 0.4 ? 'key' : w < 0.56 ? 'levers' : w < 0.7 ? 'weight' : w < 0.85 ? 'lights' : 'word'; delete g.hours; }
      if (g.how === 'levers') { const m = [...MARKS].sort(() => r() - 0.5).slice(0, 3 + Math.round(danger)); g.rule = { marks: m, order: m.map((_, k) => k).sort(() => r() - 0.5) }; }
      if (g.how === 'weight') g.rule = { load: 30 + Math.round(r() * 6) * 10 }; if (g.how === 'lights') g.rule = { lights: 2 + Math.floor(r() * 3) }; if (g.how === 'word') g.rule = { word: pick(WORDS) }; if (g.how === 'false') g.hours = 0.4;
    }
    if (plan.was !== 'cave' && !c.sealed && list.length > 1 && c.id !== start && c.id !== exit && r() < 0.08 + danger * 0.1) { const g = gates[list[0]!]!; if (g.how === 'open') g.how = 'bars'; }
  }
  // ------------------------------------------------ what stands in the rooms
  const mouths = gates.map((g) => ({ g, ox: -Math.sin(g.yaw), oz: -Math.cos(g.yaw) })), clear = (c: Chamber, x: number, z: number, q: number): boolean => {
    for (const { g } of mouths) if (g.room === c.id) { const ax = g.x, az = g.z, bx = c.x - ax, bz = c.z - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1), 0, 1); if (Math.hypot(x - ax - bx * t, z - az - bz * t) < q + 1.15) return false; }
    for (const st of [c.id === start ? up : undefined, c.id === exit ? down : undefined]) if (st) { const bx = c.x - st.x, bz = c.z - st.z, t = clamp(((x - st.x) * bx + (z - st.z) * bz) / (bx * bx + bz * bz || 1), 0, 1); if (Math.hypot(x - st.x - bx * t, z - st.z - bz * t) < q + 1.15) return false; }
    return Math.hypot(x - c.x, z - c.z) > q + 0.9 && props.every((p) => !p.solid || Math.hypot(p.x - x, p.z - z) > p.size + q + 0.75);
  };
  const FOOT: Partial<Record<PropKind, number>> = { pillar: 0.55, table: 0.75, shelf: 0.6, tomb: 0.95, engine: 1.5, wheel: 1.1, tank: 1.2, statue: 0.55, altar: 0.9, bunk: 0.8, rack: 0.55, barrel: 0.4, crate: 0.45, cart: 0.8, rubble: 0.8, stalagmite: 0.4, crystal: 0.5, brazier: 0.35, orrery: 1.3, cage: 0.8, urn: 0.35, hearth: 0.7, bench: 0.55 };
  const stand = (c: Chamber, kind: PropKind, x: number, z: number, yaw: number, scale = 1): boolean => {
    const q = (FOOT[kind] ?? 0) * scale, k = cellOf(z) * CELLS + cellOf(x); if (cells[k] !== 1 || of[k] !== c.id || c.pool && floor[k]! < c.floor - 0.1) return false; if (q && !clear(c, x, z, q)) return false;
    if (q) { for (let j = cellOf(z - q); j <= cellOf(z + q); j++) for (let i = cellOf(x - q); i <= cellOf(x + q); i++) if (Math.hypot(mid(i) - x, mid(j) - z) < q && cells[j * CELLS + i] === 1) cells[j * CELLS + i] = 2; }
    props.push({ kind, x, z, y: floor[k]!, yaw, size: q || scale, ...(q ? { solid: true } : {}) }); return true;
  };
  const along = (c: Chamber, kind: PropKind, many: number, off: number, scale = 1): void => { for (let t = 0; t < many; t++) { const side = Math.floor(r() * 4), [ox, oz] = SIDES[side]!, o = (r() - 0.5) * ((ox ? c.d : c.w) - 2); stand(c, kind, c.x + (ox ? ox * (c.w / 2 - off) : o), c.z + (oz ? oz * (c.d / 2 - off) : o), facing(-ox, -oz), scale); } };
  const strew = (c: Chamber, kind: PropKind, many: number, scale: [number, number] = [0.8, 1.2]): void => { for (let t = 0; t < many; t++) { const [x, z] = inRoom(c, 0.9); stand(c, kind, x, z, r() * 6.283, span(scale)); } };
  const rows = (c: Chamber, kind: PropKind, gap: number, off: number, scale = 1): void => { const n0 = Math.max(1, Math.floor((c.w - off * 2) / gap)), m0 = Math.max(1, Math.floor((c.d - off * 2) / gap)); for (let i = 0; i <= n0; i++) for (let j = 0; j <= m0; j++) stand(c, kind, c.x - (n0 * gap) / 2 + i * gap, c.z - (m0 * gap) / 2 + j * gap, 0, scale); };
  const furnish: Record<string, (c: Chamber) => void> = {
    'machine hall': (c) => { rows(c, 'engine', 6, 3); along(c, 'pipe', 6, 0.35); }, 'boiler room': (c) => { strew(c, 'tank', 3); along(c, 'pipe', 5, 0.35); }, workshop: (c) => { strew(c, 'table', 3); along(c, 'rack', 3, 0.8); strew(c, 'wheel', 1); }, 'gauge room': (c) => { along(c, 'shelf', 3, 0.8); strew(c, 'orrery', 1); }, office: (c) => { strew(c, 'table', 1); along(c, 'shelf', 3, 0.8); }, core: (c) => { stand(c, 'orrery', c.x + c.w * 0.27, c.z, 0, 1.3); rows(c, 'pillar', 5, 2); along(c, 'pipe', 6, 0.35); },
    classroom: (c) => rows(c, 'bench', 2.6, 2), library: (c) => { along(c, 'shelf', 12, 0.8); strew(c, 'table', 2); }, dormitory: (c) => along(c, 'bunk', 8, 1.1), refectory: (c) => rows(c, 'table', 3.4, 2.2), 'practice hall': (c) => { along(c, 'statue', 4, 1); strew(c, 'glyph', 3); }, archive: (c) => { along(c, 'shelf', 14, 0.8); strew(c, 'orrery', 1); strew(c, 'table', 2); }, cell: (c) => { along(c, 'bunk', 1, 1.1); along(c, 'table', 1, 1); },
    nave: (c) => { rows(c, 'pillar', 4.2, 2.2); along(c, 'statue', 3, 1); }, chapel: (c) => { along(c, 'altar', 1, 1.2); strew(c, 'brazier', 2); }, crypt: (c) => rows(c, 'tomb', 3.6, 2.2), vestry: (c) => along(c, 'rack', 4, 0.8), sanctum: (c) => { along(c, 'altar', 1, 1.4); rows(c, 'pillar', 5, 2); strew(c, 'glyph', 4); },
    'niche gallery': (c) => { along(c, 'niche', 16, 0.3); strew(c, 'urn', 3); }, antechamber: (c) => { along(c, 'statue', 4, 1); strew(c, 'urn', 3); }, 'offering room': (c) => { strew(c, 'urn', 7); along(c, 'altar', 1, 1.2); }, 'burial room': (c) => rows(c, 'tomb', 3.8, 2.2), 'false tomb': (c) => { strew(c, 'tomb', 1); strew(c, 'glyph', 2); }, 'burial chamber': (c) => { stand(c, 'tomb', c.x + c.w * 0.25, c.z, 1.57, 1.3); along(c, 'statue', 6, 1); strew(c, 'urn', 5); },
    'guard room': (c) => { strew(c, 'table', 1); along(c, 'rack', 3, 0.8); }, armoury: (c) => along(c, 'rack', 9, 0.8), prison: (c) => rows(c, 'cage', 3.4, 1.9), 'bunk room': (c) => along(c, 'bunk', 7, 1.1), strongroom: (c) => { along(c, 'crate', 6, 0.8); along(c, 'rack', 3, 0.8); }, store: (c) => { strew(c, 'crate', 6); strew(c, 'barrel', 6); }, granary: (c) => strew(c, 'barrel', 10), cellar: (c) => { along(c, 'barrel', 9, 0.8); }, 'counting room': (c) => { strew(c, 'table', 2); along(c, 'shelf', 3, 0.8); }, vault: (c) => { rows(c, 'pillar', 4.5, 2); along(c, 'crate', 7, 0.8); },
    hall: (c) => rows(c, 'pillar', 4.6, 2.2), kitchen: (c) => { along(c, 'hearth', 2, 0.9); strew(c, 'table', 2); along(c, 'barrel', 3, 0.7); }, dwelling: (c) => { along(c, 'bunk', 2, 1.1); strew(c, 'table', 1); along(c, 'hearth', 1, 0.9); }, council: (c) => { rows(c, 'pillar', 5, 2.2); strew(c, 'statue', 2); strew(c, 'table', 1); },
    cavern: (c) => { strew(c, 'stalagmite', 7, [0.6, 1.9]); strew(c, 'stalactite', 9); }, grotto: (c) => { strew(c, 'crystal', 5, [0.6, 1.5]); strew(c, 'stalactite', 6); }, den: (c) => strew(c, 'bones', 6), pool: (c) => strew(c, 'mushroom', 6), dock: (c) => { along(c, 'crate', 5, 0.7); along(c, 'barrel', 4, 0.6); }, dripstones: (c) => { strew(c, 'stalagmite', 13, [0.5, 1.8]); strew(c, 'stalactite', 14); }, 'mushroom bed': (c) => strew(c, 'mushroom', 16, [0.6, 2.4]), heart: (c) => { strew(c, 'crystal', 10, [0.8, 2.2]); strew(c, 'stalactite', 8); }, 'working face': (c) => { strew(c, 'prop', 4); strew(c, 'cart', 1); strew(c, 'rubble', 3); }, 'deep vein': (c) => { strew(c, 'crystal', 8, [0.7, 1.7]); strew(c, 'prop', 4); strew(c, 'cart', 1); },
  };
  for (const c of rooms) {
    furnish[c.use]?.(c); if (plan.was === 'camp') strew(c, 'prop', 2); if (r() < ruin * 1.6) strew(c, 'rubble', 2 + Math.floor(r() * 3), [0.6, 1.4]); if (r() < 0.25 + n * 0.08) strew(c, 'web', 2); if (n < 2 && r() < 0.35) strew(c, 'roots', 3); if (plan.fell !== 'left' && r() < 0.2 + danger * 0.3) strew(c, 'bones', 2);
    // Old light: some rooms have it, most are black.
    if (r() < (c.id === prize ? 0.95 : c.id === start ? 0.3 : 0.4)) { const kind = c.pool && r() < 0.6 ? 'water' : pick(s.light), color = pick(GLOW[kind]), many = 1 + Math.floor(r() * (c.w > 12 ? 3 : 2)); for (let i = 0; i < many; i++) { const [x, z] = inRoom(c, 1), y = kind === 'lamp' ? c.floor + Math.min(c.high - 0.4, 2.4 + r()) : kind === 'water' ? -0.6 : ground(x, z) + 0.35; if (kind === 'crystal') stand(c, 'crystal', x, z, r() * 6, 0.8); if (kind === 'fungus') stand(c, 'mushroom', x, z, r() * 6, 1.3); if (kind === 'ember') stand(c, 'brazier', x, z, 0, 1); lights.push({ x: kind === 'water' ? c.x : x, y, z: kind === 'water' ? c.z : z, kind, power: 0.5 + r() * 0.6, color }); if (kind === 'water') break; } }
    // Worth and danger both grow with the way one has come.
    const depth = clamp(danger * 0.75 + (c.steps / Math.max(1, steps[order[0]!]!)) * 0.25, 0, 1), many = c.id === prize ? 3 : c.sealed ? 2 : c.id === start ? 0 : r() < 0.35 + depth * 0.35 ? 1 : 0;
    for (let i = 0; i < many; i++) { let [x, z] = inRoom(c, 0.9); for (let t = 0; t < 12 && cells[cellOf(z) * CELLS + cellOf(x)] !== 1; t++) [x, z] = inRoom(c, 0.9); const how: Spot['how'] = c.pool && i === 0 ? 'drowned' : c.sealed && i ? 'sealed' : r() < 0.45 ? 'chest' : r() < 0.4 ? 'hidden' : r() < 0.25 ? 'buried' : 'open'; if (how === 'drowned') { x = c.x; z = c.z; } spots.push({ key: [n, c.id, i].join('.'), room: c.id, x, y: ground(x, z), z, how, depth }); }
    if (c.id !== start && c.id !== exit && c.steps > 1 && !c.sealed && (c.w * c.d > 50 || c.use === 'den') && r() < 0.3 + danger * 0.3) c.lair = true;
  }
  if (!rooms.some((c) => c.lair)) { const c = rooms.filter((x) => x.id !== start && x.id !== exit && !x.sealed).sort((a, b) => b.w * b.d - a.w * a.d)[0]; if (c) c.lair = true; }
  // A key lies in another room that can be come by.
  for (const g of gates) if (g.how === 'key') { const c = pick(rooms.filter((x) => x.id !== g.room && x.id !== start && !x.sealed)), [x, z] = inRoom(c, 0.9), key = [n, c.id, 'k' + g.id].join('.'); spots.push({ key, room: c.id, x, y: ground(x, z), z, how: r() < 0.5 ? 'open' : 'hidden', depth: danger }); g.rule = { key }; }
  const SIGNS: Record<Trap['what'], string> = { darts: 'a row of small round holes in the wall', slab: 'a stone overhead with fresh dust round its edge', pit: 'floor boards that sag a little', dust: 'a grey powder lying in a thin line', alarm: 'a cord stretched at the height of an ankle' };
  if (plan.was !== 'cave') for (const g of gates) if (g.room !== start && r() < 0.05 + danger * 0.2) { const [ox, oz] = [-Math.sin(g.yaw), -Math.cos(g.yaw)], what = pick(['darts', 'slab', 'pit', 'dust', 'alarm'] as const); traps.push({ id: n + '.t' + traps.length, x: g.x + ox * 1.5, z: g.z + oz * 1.5, what, sign: SIGNS[what] }); }
  let shaft: Level['shaft']; if (!last && r() < 0.5) { const c = pick(rooms.filter((x) => x.id !== start && x.id !== exit && !x.pool && !x.drowned)); for (let t = 0; c && t < 20 && !shaft; t++) { const [x, z] = inRoom(c, 1.6); if (clear(c, x, z, 1)) { shaft = { x, z, room: c.id }; for (let j = cellOf(z - 0.9); j <= cellOf(z + 0.9); j++) for (let i = cellOf(x - 0.9); i <= cellOf(x + 0.9); i++) if (cells[j * CELLS + i] === 1 && Math.hypot(mid(i) - x, mid(j) - z) < 0.95) cells[j * CELLS + i] = 2; } } }
  const land = pick(rooms.filter((c) => c.id !== start && !c.sealed && !c.pool && !c.drowned && c.id !== exit)) ?? rooms[start]!;
  // Gates last: their number stands in the cells they fill, right across the mouth and through any gap beside it.
  for (const [i, g] of gates.entries()) if (g.how !== 'open') { const ox = -Math.sin(g.yaw), oz = -Math.cos(g.yaw); for (let k = -0.25; k <= 0.26; k += 0.25) for (let o = -g.w / 2 - 0.5; o <= g.w / 2 + 0.5; o += 0.25) { const c = cellOf(g.z + oz * k + ox * o) * CELLS + cellOf(g.x + ox * k - oz * o); if (cells[c]) cells[c] = 16 + i; } }
  return { plan, n, key: plan.id + '/' + n, rooms, gates, props, lights, traps, spots, up, ...(down ? { down } : {}), ...(shaft ? { shaft } : {}), landing: { x: land.x, z: land.z, room: land.id }, danger, cells, floor, roof, of };
}
/** The cheapest way through the rock on a lattice of one metre, round every room. grain makes it wander. */
function thread(blocked: Uint8Array, grit: Float32Array, from: [number, number], to: [number, number], grain: number): [number, number][] | undefined {
  const S = COARSE, cost = new Float32Array(S * S).fill(Infinity), prev = new Int32Array(S * S).fill(-1), a = from[1] * S + from[0], b = to[1] * S + to[0], heap: [number, number][] = [[0, a]]; cost[a] = 0;
  const push = (v: [number, number]): void => { let i = heap.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p]![0] <= v[0]) break; heap[i] = heap[p]!; i = p; } heap[i] = v; }, pop = (): [number, number] => { const top = heap[0]!, v = heap.pop()!; if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1]![0] < heap[c]![0]) c++; if (heap[c]![0] >= v[0]) break; heap[i] = heap[c]!; i = c; } heap[i] = v; } return top; };
  while (heap.length) { const [, c] = pop(); if (c === b) { const out: [number, number][] = []; for (let k = b; k >= 0; k = prev[k]!) out.push([k % S, Math.floor(k / S)]); return out.reverse(); } const i = c % S, j = Math.floor(c / S), was = prev[c]! >= 0 ? c - prev[c]! : 0; for (const o of [1, -1, S, -S]) { const x = i + (o === 1 ? 1 : o === -1 ? -1 : 0), z = j + (o === S ? 1 : o === -S ? -1 : 0); if (x < 3 || z < 3 || x > S - 4 || z > S - 4 || blocked[c + o]) continue; const g = cost[c]! + 1 + grit[c + o]! * grain + (was && was !== o ? 0.8 : 0); if (g < cost[c + o]!) { cost[c + o] = g; prev[c + o] = c; push([g + Math.abs(x - to[0]) + Math.abs(z - to[1]), c + o]); } } }
  return undefined;
}

/** Walks a level as somebody would who opens what can be opened with what has been come by. whole: every room and every find can be reached. */
export function solve(l: Level, slope = 1.35): { whole: boolean; exit: boolean; rooms: number; opened: string[]; free: number; steepest: number } {
  const open = new Set<number>(), seen = new Uint8Array(l.cells.length); let steepest = 0; const opened: string[] = [], c0 = cellOf(l.up.foot[1]) * CELLS + cellOf(l.up.foot[0]), q = [c0]; seen[c0] = 1; const wait = new Map<number, number[]>();
  const spread = (): void => { while (q.length) { const c = q.pop()!; for (const o of [1, -1, CELLS, -CELLS]) { const k = c + o; if (seen[k]) continue; const v = l.cells[k]!; if (!v || v === 2) continue; const up = Math.abs(l.floor[k]! - l.floor[c]!) / GRAIN; if (up > slope) continue; if (v >= 16 && !open.has(v - 16)) { const w = wait.get(v - 16); if (w) w.push(k); else wait.set(v - 16, [k]); continue; } steepest = Math.max(steepest, up); seen[k] = 1; q.push(k); } } };
  const got = (key: string): boolean => { const s = l.spots.find((x) => x.key === key); return !!s && touch(s.x, s.z, 1.4); }, touch = (x: number, z: number, r: number): boolean => { for (let j = cellOf(z - r); j <= cellOf(z + r); j++) for (let i = cellOf(x - r); i <= cellOf(x + r); i++) if (seen[j * CELLS + i]) return true; return false; };
  for (let more = true; more;) { spread(); more = false; for (const [i, at] of [...wait]) { const g = l.gates[i]!; if (g.how === 'key' && !got(g.rule!.key!)) continue; open.add(i); opened.push(g.id + ' ' + g.how); wait.delete(i); for (const k of at) if (!seen[k]) { seen[k] = 1; q.push(k); } more = true; } }
  const reached = l.rooms.filter((c) => touch(c.x, c.z, 1.2)).length, exit = !l.down || touch(l.down.x, l.down.z, 0.5); let free = 0; for (const v of seen) free += v;
  return { whole: reached === l.rooms.length && exit && l.spots.every((s) => touch(s.x, s.z, 1.5)) && touch(l.up.x, l.up.z, 0.5) && touch(l.landing.x, l.landing.z, 1), exit, rooms: reached, opened, free, steepest };
}

// ---------------------------------------------------------------- where the levels lie
// The sea round the land of the dead stays empty of everything else, so the patches keep their distance to its middle and lie on whole squares of the ground.
const COLS = 30, ROWS = 41, WEST = -2432, EAST = 512, NORTH = Math.ceil((MID.z - 2700) / SIDE) * SIDE;
export const SLOTS = COLS * ROWS;
/** Middle of a patch. */
export const slotAt = (i: number): { x: number; z: number } => { const c = i % COLS, r = Math.floor(i / COLS); return { x: (c < 15 ? WEST + c * SIDE : EAST + (c - 15) * SIDE) + HALF, z: NORTH + r * SIDE + HALF }; };
/** The patch around a point, or -1 on ordinary land. */
export function slotOf(x: number, z: number): number { if (z < NORTH || z >= NORTH + ROWS * SIDE) return -1; const c = x >= WEST && x < WEST + 15 * SIDE ? Math.floor((x - WEST) / SIDE) : x >= EAST && x < EAST + 15 * SIDE ? 15 + Math.floor((x - EAST) / SIDE) : -1; return c < 0 ? -1 : Math.floor((z - NORTH) / SIDE) * COLS + c; }
export interface Laid { slot: number; x: number; z: number; level: Level; /** Ways that stand open now, by the number of the gate. */ open: Set<number> }
/** What lies where in the world that is open. One process has one world. */
const laid = new Map<number, Laid>();
export const inDeeps = (x: number, z: number): boolean => slotOf(x, z) >= 0;
/** Lays a patch that is asked for and not made yet. Set by whoever knows what belongs there. */
export const LAYER: { need?: (slot: number) => void } = {};
export const deepAt = (x: number, z: number): Laid | undefined => { const i = slotOf(x, z); if (i < 0) return undefined; const l = laid.get(i); if (l) return l; LAYER.need?.(i); return laid.get(i); };
export const allLaid = (): IterableIterator<Laid> => laid.values();
export function layDeep(slot: number, plan: DeepPlan, n: number, open: Iterable<number> = []): Laid { const old = laid.get(slot); if (old && old.level.key === plan.id + '/' + n) { old.open = new Set(open); return old; } const l: Laid = { slot, ...slotAt(slot), level: makeLevel(plan, n), open: new Set(open) }; if (laid.size > 60) laid.delete(laid.keys().next().value!); laid.set(slot, l); return l; }
/** Lays a level that was not made from a seed, in place of what lay there. */
export function layMade(slot: number, level: Level, open: Iterable<number> = []): Laid { laid.delete(slot); const l: Laid = { slot, ...slotAt(slot), level, open: new Set(open) }; if (laid.size > 60) laid.delete(laid.keys().next().value!); laid.set(slot, l); return l; }
export const clearDeeps = (): void => laid.clear();
const spotIn = (l: Laid, x: number, z: number): number => clamp(cellOf(z - l.z), 0, CELLS - 1) * CELLS + clamp(cellOf(x - l.x), 0, CELLS - 1);
/** Height of the floor. Between the cells it runs evenly, so that nobody walks in steps. */
export function deepGround(x: number, z: number): number {
  const l = deepAt(x, z); if (!l) return -9; const u = clamp((x - l.x + HALF) / GRAIN - 0.5, 0, CELLS - 1.001), v = clamp((z - l.z + HALF) / GRAIN - 0.5, 0, CELLS - 1.001), i = Math.floor(u), j = Math.floor(v), f = l.level.floor, k = j * CELLS + i; return lerp(lerp(f[k]!, f[k + 1]!, u - i), lerp(f[k + CELLS]!, f[k + CELLS + 1]!, u - i), v - j);
}
export function deepRoof(x: number, z: number): number | undefined { const l = deepAt(x, z); return l && l.level.cells[spotIn(l, x, z)] ? l.level.roof[spotIn(l, x, z)] : undefined; }
/** Rock, something solid, or a way that is shut. */
export function deepBlocked(x: number, z: number): boolean { const l = deepAt(x, z); if (!l) return true; const v = l.level.cells[spotIn(l, x, z)]!; return v === 0 || v === 2 || v >= 16 && !l.open.has(v - 16); }
/** Rock or a shut way, which also stops sight and sound. */
export function deepWalled(x: number, z: number): boolean { const l = deepAt(x, z); if (!l) return true; const v = l.level.cells[spotIn(l, x, z)]!; return v === 0 || v >= 16 && !l.open.has(v - 16) && l.level.gates[v - 16]!.how !== 'bars'; }
/** Whether a look goes from one point to the other without rock or a shut door between them. */
export function deepSees(x0: number, z0: number, x1: number, z1: number): boolean { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.4); for (let i = 1; i < n; i++) if (deepWalled(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n)) return false; return slotOf(x0, z0) === slotOf(x1, z1); }
/** Whether something of the old age still gives light here. */
export function deepLit(x: number, z: number, r = 5): boolean { const l = deepAt(x, z); return !!l && l.level.lights.some((q) => Math.hypot(q.x + l.x - x, q.z + l.z - z) < r * (0.6 + q.power)); }
export function chamberAt(x: number, z: number): Chamber | undefined { const l = deepAt(x, z); return l && l.level.rooms[l.level.of[spotIn(l, x, z)]!]; }
