// Rooms and ways that people dig themselves. Server and page make the same level from the same record, block by block.
// It is a level like those of deeps.ts, only that it comes from what was done and not from a seed.
import { CELLS, GRAIN, SIDE, type Gate, type Level, type Trap } from './deeps.ts';

/** What the ground is made of, from the softest to the hardest. A block keeps the number of its place in this list. */
export const GROUNDS = ['sand', 'soil', 'clay', 'soft', 'rock'] as const;
export type Ground = (typeof GROUNDS)[number];
/** Height of a way that is dug, and of its floor while it is dry. The water of a level lies at nought. */
export const HIGH = 2.3, DRY = 0.5;
/** No block lies further out than this many metres from the foot of the first stair. */
export const FAR = 52;
/** What holds the roof over a block: nothing, timber, or stone set in an arch. */
export type Held = 0 | 1 | 2;
/** One metre by one metre that was dug out. i and j count metres from the foot of the first stair. */
export type DugBlock = [i: number, j: number, ground: number, held: Held, crack: 0 | 1 | 2 | 3, fallen: 0 | 1];
/** A stair: the middle of its foot, and where it leads off from there. */
export interface Flight { x: number; z: number; ox: number; oz: number }
export interface DugTrap { id: string; i: number; j: number; what: Trap['what']; sign: string }
/** All that is needed to draw and to walk one level that somebody dug. */
export interface Dug {
  id: string; n: number; seed: string; /** Metres of water on the floor. */ wet: number; blocks: DugBlock[];
  /** The block that is being worked on: how much of it is out, 0 to 1, and from which side. */ face?: [i: number, j: number, part: number, di: number, dj: number];
  /** Doors, and whether the way through runs along x. */ doors: [i: number, j: number, alongX: 0 | 1, lock: 0 | 1][];
  traps: DugTrap[]; up: Flight; down?: Flight;
  /** Other ways out into the open. */ outs: [i: number, j: number][];
  /** Holes that were broken into something older, and which way. */ holes: [i: number, j: number, di: number, dj: number][];
  /** What the walls show, where it is not the ground of the block before them. ore: 1 a red band of iron ore. */ walls: [i: number, j: number, ground: number, ore: 0 | 1][];
}
/** What the page needs beyond an ordinary level. ground is one more than the place in GROUNDS, 0 where nothing is known, and 8 more where ore shows. */
export interface DugLook { from: Dug; ground: Uint8Array }

const HALF = SIDE / 2, cellOf = (v: number): number => Math.floor((v + HALF) / GRAIN);
export const blockKey = (i: number, j: number): string => i + ',' + j;
/** The three and a half metres that a stair takes, two wide, with the foot beside them. */
export function stairRoom(f: Flight, side = 0, foot = 0): [number, number][] {
  const out: [number, number][] = []; for (let k = -foot; k < 4; k++) for (let o = -1 - side; o < 1 + side; o++) out.push([Math.floor(f.x + f.ox * (k + 0.5) - f.oz * (o + 0.5)), Math.floor(f.z + f.oz * (k + 0.5) + f.ox * (o + 0.5))]); return out;
}
/** The four blocks one stands on at the foot of a stair. */
export function landing(f: Flight): [number, number][] { const out: [number, number][] = []; for (let k = 0; k < 2; k++) for (const o of [-1, 0]) out.push([Math.floor(f.x - f.ox * (k + 0.5) - f.oz * (o + 0.5)), Math.floor(f.z - f.oz * (k + 0.5) + f.ox * (o + 0.5))]); return out; }
/** Where the stair of the level below comes in, for a stair that leads down. */
export const below = (f: Flight): Flight => ({ x: f.x + f.ox * 7, z: f.z + f.oz * 7, ox: -f.ox, oz: -f.oz });
/** Which quarters of a block are out already, those towards the digger first. */
export function quarters(part: number, di: number, dj: number): [number, number][] { return ([[0, 0], [1, 0], [0, 1], [1, 1]] as [number, number][]).sort((a, b) => (b[0] - a[0]) * di + (b[1] - a[1]) * dj).slice(0, Math.min(3, Math.floor(part * 4))); }

export function dugLevel(d: Dug): Level {
  const N = CELLS * CELLS, y = d.wet > 0.02 ? -d.wet : DRY, cells = new Uint8Array(N), floor = new Float32Array(N).fill(y), roof = new Float32Array(N).fill(y + HIGH), of = new Int16Array(N).fill(-1), ground = new Uint8Array(N);
  const at = (i: number, j: number, a: number, b: number): number => (2 * (j + HALF) + b) * CELLS + 2 * (i + HALF) + a, each = (i: number, j: number, f: (c: number) => void): void => { for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) f(at(i, j, a, b)); };
  for (const [i, j, g, ore] of d.walls) each(i, j, (c) => { ground[c] = g + 1 + (ore ? 8 : 0); });
  const props: Level['props'] = [], rough = (i: number, j: number, k: number): number => ((Math.imul(i * 73856093 ^ j * 19349663 ^ k * 83492791, 2654435761) >>> 0) / 4294967296);
  for (const [i, j, g, held, , fallen] of d.blocks) each(i, j, (c) => { cells[c] = fallen ? 2 : 1; ground[c] = g + 1; of[c] = held === 2 ? 2 : 0; roof[c] = y + HIGH + (held === 2 ? 0.1 : 0.18 * rough(i, j, c)); });
  if (d.face) { const [i, j, part, di, dj] = d.face; for (const [a, b] of quarters(part, di, dj)) { const c = at(i, j, a, b); if (!cells[c]) { cells[c] = 1; of[c] = 0; if (!ground[c]) ground[c] = 2; } } }
  const flight = (f: Flight, dir: 1 | -1): Level['up'] => {
    for (let k = -0.5; k <= 3.4; k += 0.25) for (let o = -0.75; o <= 0.76; o += 0.5) { const c = cellOf(f.z + f.oz * k + f.ox * o) * CELLS + cellOf(f.x + f.ox * k - f.oz * o); if (!cells[c]) { cells[c] = 1; of[c] = 0; } floor[c] = y + Math.max(0, k) * 0.42 * dir; roof[c] = y + HIGH + 0.5 + Math.max(0, k) * (dir > 0 ? 0.42 : -0.3); if (!ground[c]) ground[c] = 2; }
    return { x: f.x + f.ox * 2.8, z: f.z + f.oz * 2.8, y: y + 1.18 * dir, yaw: Math.atan2(-f.ox, -f.oz), foot: [f.x - f.ox * 1.2, f.z - f.oz * 1.2] };
  };
  const up = flight(d.up, 1), down = d.down && flight(d.down, -1), foot = landing(d.up)[0]!;
  const gates: Gate[] = d.doors.map(([i, j, x, lock], k) => { each(i, j, (c) => { cells[c] = 16 + k; }); return { id: d.n + '.g' + k, room: 0, x: i + 0.5, z: j + 0.5, yaw: x ? -Math.PI / 2 : 0, w: 1, how: lock ? 'key' as const : 'door' as const }; });
  // The rock beside a stair takes its height, so that no edge there reads as a slope.
  for (const f of [d.up, d.down]) if (f) for (let k = 0; k <= 3.4; k += 0.25) for (const o of [-1.25, 1.25]) { const c = cellOf(f.z + f.oz * k + f.ox * o) * CELLS + cellOf(f.x + f.ox * k - f.oz * o), q = cellOf(f.z + f.oz * k + f.ox * o * 0.6) * CELLS + cellOf(f.x + f.ox * k - f.oz * o * 0.6); if (!cells[c]) { floor[c] = floor[q]!; roof[c] = roof[q]!; } }
  const room = (id: number, shape: 'cave' | 'square'): Level['rooms'][number] => ({ id, use: 'dug', x: foot[0], z: foot[1], w: 2, d: 2, shape, floor: y, high: HIGH, steps: 0 });
  return { plan: { v: 0, id: d.id, seed: d.seed, was: 'camp', fell: 'left', deep: d.n + 1, far: 0 }, n: d.n, key: d.id + '/' + d.n, rooms: [room(0, 'cave'), room(1, 'cave'), room(2, 'square')], gates, props, lights: [], traps: d.traps.map((t) => ({ id: d.n + '.' + t.id, x: t.i + 0.5, z: t.j + 0.5, what: t.what, sign: t.sign })), spots: [], up, ...(down ? { down } : {}), landing: { x: up.foot[0], z: up.foot[1], room: 0 }, danger: 0, cells, floor, roof, of, dug: { from: d, ground } };
}
