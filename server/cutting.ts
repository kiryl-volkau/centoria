// What a list of operations at the machine bench makes of a block: reading the list, refusing what cannot be done, and reckoning shape, time and energy.
// It knows nothing of the world, so that it can be reckoned beside it, see cutting-worker.ts.
import { SECOND, type Vec3 } from '../shared/units.ts';
import type { Material, Shape } from '../shared/scene.ts';
import { ACROSS, CUT_LIMITS, Grid, area, convexes, crossed, hulls, lineLength, moved, settled, tidy, type Cut, type Way } from '../shared/cuts.ts';
import { strokes } from '../shared/strokes.ts';
import { volume } from './catalog.ts';
import { add, clamp, sub } from './util.ts';

/** What the tools can do. The manual in the hall says the same, see devices/images/hall/manual.js. */
export const BENCH = {
  /** Metres to either side of the middle of the bench, and into the piece. */ reach: [1, 0.4] as const, deep: 0.12, hollow: 0.3, swing: 0.35,
  /** Width of the saw and of the milling tool. */ kerf: 0.003, tool: 0.004, power: 750, feed: 0.04, setting: 6, operations: 40, least: 3e-6,
};
/** Joules to turn a cubic metre into chips, and how deep the tool goes at once. */
export const WORKABLE: Partial<Record<Material, [work: number, pass: number]>> = { pine: [5e7, 0.012], driftwood: [5e7, 0.012], plastic: [6e7, 0.012], leather: [3e7, 0.012], clay: [5e6, 0.03], copper: [2.5e9, 0.003], bronze: [2e9, 0.003] };

type Pair = [number, number];
export type Operation =
  | { do: 'mill'; face: Face; points?: Pair[]; circle?: [number, number, number]; depth: number }
  | { do: 'outline'; face: Face; points?: Pair[]; circle?: [number, number, number] }
  | { do: 'turn'; axis: AxisName; profile: Pair[] }
  | { do: 'hollow'; face: Face; at?: Pair; profile: Pair[] }
  | { do: 'engrave'; face: Face; lines?: Pair[][]; text?: string; at?: Pair; size?: number; width: number; depth: number }
  | { do: 'cut'; axis: AxisName; at: number };
type Face = 'top' | 'bottom' | 'front' | 'back' | 'start' | 'end';
type AxisName = 'length' | 'height' | 'width';
/** The block as it was when it was fixed. All places in a program are measured on it, however much is gone by now. */
export interface Zero { size: Vec3; /** Its middle, seen from the middle of the piece that is left. */ at: Vec3 }
export interface Piece { size: Vec3; cuts: Cut[]; v: number; /** The mark of its shape, once tools have been at it. */ h?: string }

const WAY: Record<AxisName, Way> = { length: 0, height: 1, width: 2 };
/** Axis and side of a face, and where its two directions run for somebody who looks at it from outside. */
const FACES: Record<Face, { a: Way; s: 1 | -1; u: [Way, 1 | -1]; v: [Way, 1 | -1] }> = {
  top: { a: 1, s: 1, u: [0, 1], v: [2, -1] }, bottom: { a: 1, s: -1, u: [0, 1], v: [2, 1] }, front: { a: 2, s: 1, u: [0, 1], v: [1, 1] },
  back: { a: 2, s: -1, u: [0, -1], v: [1, 1] }, end: { a: 0, s: 1, u: [2, -1], v: [1, 1] }, start: { a: 0, s: -1, u: [2, 1], v: [1, 1] },
};
export const pieceOf = (s: Shape, bark = false): Piece | undefined => (s.type === 'box' ? { size: s.size, cuts: s.worked?.cuts ?? [], v: volume(s) } : s.type === 'cylinder' ? { size: [s.length, s.radius * 2, s.radius * 2], cuts: [{ k: 'turn', a: 0, at: [0, 0], r: [[-s.length / 2, s.radius], [s.length / 2, s.radius]], ...(bark ? { grown: true as const } : {}) }], v: volume(s) } : undefined);
// ---------------------------------------------------------------- reading what a program asks for
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) < 10;
const pair = (x: unknown): x is Pair => Array.isArray(x) && x.length === 2 && x.every(num);
const pairs = (x: unknown, least: number, most: number): x is Pair[] => Array.isArray(x) && x.length >= least && x.length <= most && x.every(pair);
/** Checks only the form of a list. Whether it fits the piece is seen later. */
export function readOperations(raw: unknown): Operation[] | string {
  const all = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? [raw] : []; if (!all.length) return 'there is no operation in the list'; if (all.length > BENCH.operations) return `a list has at most ${BENCH.operations} operations`;
  let points = 0; const out: Operation[] = [];
  for (const [i, x] of (all as Record<string, unknown>[]).entries()) {
    const no = (why: string): string => `operation ${i + 1}: ${why}`; if (!x || typeof x !== 'object') return no('it is not an object');
    const face = (x.face ?? 'top') as Face, axis = x.axis as AxisName; if (['mill', 'outline', 'hollow', 'engrave'].includes(String(x.do)) && !FACES[face]) return no('face is one of ' + Object.keys(FACES).join(', ')); if ((x.do === 'turn' || x.do === 'cut') && WAY[axis] === undefined) return no('axis is length, height or width');
    if (x.do === 'mill' || x.do === 'outline') {
      const c = x.circle as [number, number, number] | undefined; if (c === undefined ? !pairs(x.points, 3, CUT_LIMITS.corners) : !(Array.isArray(c) && c.length === 3 && c.every(num) && c[2] > 0)) return no(`it needs points, 3 to ${CUT_LIMITS.corners} pairs, or a circle with two places and a radius`);
      points += c ? 1 : (x.points as Pair[]).length; const what = c ? { circle: c } : { points: x.points as Pair[] };
      if (x.do === 'mill') { if (!num(x.depth) || x.depth <= 0) return no('it needs a depth in metres'); out.push({ do: 'mill', face, ...what, depth: x.depth }); } else out.push({ do: 'outline', face, ...what });
    } else if (x.do === 'turn' || x.do === 'hollow') {
      if (!pairs(x.profile, 2, 60) || x.profile.some((q, k, l) => q[1] < 0 || k > 0 && q[0] < l[k - 1]![0]) || x.profile.at(-1)![0] - x.profile[0]![0] < 1e-3) return no('it needs a profile, 2 to 60 pairs of a place and a radius, with the places in rising order'); points += x.profile.length;
      if (x.do === 'turn') out.push({ do: 'turn', axis, profile: x.profile }); else { if (x.at !== undefined && !pair(x.at)) return no('at is a pair of numbers'); out.push({ do: 'hollow', face, ...(x.at ? { at: x.at } : {}), profile: x.profile }); }
    } else if (x.do === 'engrave') {
      const width = x.width ?? 0.003, depth = x.depth ?? 0.002; if (!num(width) || !num(depth) || width < 0.001 || width > 0.02 || depth <= 0 || depth > 0.005) return no('a groove is 0.001 to 0.02 wide and at most 0.005 deep');
      if (typeof x.text === 'string' && x.text.trim()) { if (x.text.length > 80) return no('a text has at most 80 signs'); if (!pair(x.at) || !num(x.size) || x.size < 0.005 || x.size > 0.5) return no('a text needs at, the lower left corner, and size, the height of the letters from 0.005 to 0.5'); out.push({ do: 'engrave', face, text: x.text.trim(), at: x.at, size: x.size, width, depth }); points += x.text.length * 8; }
      else { if (!Array.isArray(x.lines) || !x.lines.length || x.lines.length > 200 || !x.lines.every((l) => pairs(l, 2, 200))) return no('it needs lines, each a list of 2 to 200 pairs, or a text'); points += (x.lines as Pair[][]).reduce((n, l) => n + l.length, 0); out.push({ do: 'engrave', face, lines: x.lines as Pair[][], width, depth }); }
    } else if (x.do === 'cut') { if (!num(x.at)) return no('it needs a place in metres'); out.push({ do: 'cut', axis, at: x.at }); }
    else return no('do is one of mill, outline, turn, hollow, engrave, cut');
    if (points > CUT_LIMITS.points) return `a list has at most ${CUT_LIMITS.points} points`;
  }
  return out;
}

// ---------------------------------------------------------------- one operation on one piece
export interface Outcome { piece: Piece; /** Where the new middle lies, seen from the old one. */ at: Vec3; ms: number; joules: number; /** Cubic metres that became chips, and that fell off in one lump. */ chips: number; lump: number; /** The other side of a saw cut. */ rest?: { piece: Piece; at: Vec3 }; text?: string }
/** Metres of the tool from the middle of the bench. A piece is fixed with its middle over that of the bench. */
const reaches = (z: Zero, p: Vec3): boolean => Math.abs(p[0] - z.at[0]) <= BENCH.reach[0] + 1e-6 && Math.abs(p[2] - z.at[2]) <= BENCH.reach[1] + 1e-6;
function spot(z: Zero, f: Face, u: number, v: number, depth: number): Vec3 { const g = FACES[f], o: Vec3 = [0, 0, 0]; o[g.a] = z.at[g.a] + g.s * (z.size[g.a] / 2 - depth); for (const [[k, s], x] of [[g.u, u], [g.v, v]] as const) o[k] = z.at[k] + s * (x - z.size[k] / 2); return o; }
const flatOf = (z: Zero, f: Face, l: Pair[]): number[] => { const [i, j] = ACROSS[FACES[f].a]; return l.flatMap(([u, v]) => { const q = spot(z, f, u, v, 0); return [q[i], q[j]]; }); };
const around = (p: number[]): number => lineLength([[...p, p[0]!, p[1]!]]);

function cutOf(z: Zero, o: Exclude<Operation, { do: 'cut' }>, grid: Grid): Cut | string {
  if (o.do === 'turn') {
    const a = WAY[o.axis], [i, j] = ACROSS[a], L = z.size[a], place = (x: number): number => z.at[a] + (o.axis === 'width' ? L / 2 - x : x - L / 2), r = o.profile.map(([x, q]) => [place(x), q] as Pair); if (o.axis === 'width') r.reverse();
    if (Math.hypot(z.size[i], z.size[j]) / 2 > BENCH.swing) return `the piece does not clear the bench when it turns about its ${o.axis}. There is room for ${BENCH.swing} metres to each side`; if (L > 2 * BENCH.reach[0]) return `the piece is too long to turn. There is room for ${2 * BENCH.reach[0]} metres`;
    return { k: 'turn', a, at: [z.at[i], z.at[j]], r };
  }
  const g = FACES[o.face], [i, j] = ACROSS[g.a], T = z.size[g.a], plane = z.at[g.a] + (g.s * T) / 2;
  if (o.do === 'hollow') {
    const c = spot(z, o.face, ...(o.at ?? [z.size[g.u[0]] / 2, z.size[g.v[0]] / 2]), 0), deep = Math.min(o.profile.at(-1)![0], T); if (o.profile[0]![0] > 1e-6) return 'a hollow begins at the face, with the place 0'; if (deep > BENCH.hollow) return `the tool goes ${BENCH.hollow} metres into a hollow`; if (!reaches(z, c)) return 'the tool does not reach that far';
    const r = o.profile.map(([x, q]) => [plane - g.s * x, q] as Pair); r[0]![0] = plane + g.s * 0.01; if (o.profile.at(-1)![0] >= T - 1e-4) r.at(-1)![0] = plane - g.s * (T + 0.01); if (g.s > 0) r.reverse(); return { k: 'bore', a: g.a, at: [c[i], c[j]], r };
  }
  if (o.do === 'engrave') {
    let lines: Pair[][] = o.lines ?? []; if (o.text) { const s = strokes(o.text, o.size!); if (typeof s === 'string') return `the tool has no strokes for the sign "${s}"`; lines = s.map((l) => Array.from({ length: l.length / 2 }, (_, k): Pair => [o.at![0] + l[k * 2]!, o.at![1] + l[k * 2 + 1]!])); }
    // The tool only leaves a groove where there is a surface to run on.
    const out: number[][] = [], step = Math.max(0.004, Math.max(...z.size) / 150);
    for (const l of lines) { const p = flatOf(z, o.face, l); let run: number[] = []; const end = (): void => { if (run.length > 3) out.push(run); run = []; };
      for (let k = 0; k + 3 < p.length; k += 2) { const [x, y, X, Y] = [p[k]!, p[k + 1]!, p[k + 2]!, p[k + 3]!], n = Math.max(1, Math.ceil(Math.hypot(X - x, Y - y) / step)); for (let q = 0; q < n; q++) { const m = (q + 0.5) / n; if (!grid.under(g.a, g.s, x + (X - x) * m, y + (Y - y) * m, plane)) { end(); continue; } if (!run.length) run.push(x + ((X - x) * q) / n, y + ((Y - y) * q) / n); if (q === n - 1) run.push(X, Y); else if (!grid.under(g.a, g.s, x + (X - x) * ((q + 1.5) / n), y + (Y - y) * ((q + 1.5) / n), plane)) run.push(x + ((X - x) * (q + 1)) / n, y + ((Y - y) * (q + 1)) / n); } } end(); }
    if (!out.length) return 'the lines do not touch the piece on that face'; for (const l of out) for (let k = 0; k < l.length; k += 2) { const q: Vec3 = [0, 0, 0]; q[i] = l[k]!; q[j] = l[k + 1]!; q[g.a] = z.at[g.a]; if (!reaches(z, q)) return 'the tool does not reach that far'; }
    return { k: 'line', a: g.a, s: g.s, z: plane, w: o.width, d: o.depth, l: out };
  }
  let p: number[] | undefined, c: [number, number, number] | undefined;
  if (o.circle) { const q = flatOf(z, o.face, [[o.circle[0], o.circle[1]]]); c = [q[0]!, q[1]!, o.circle[2]]; if (c[2] < BENCH.tool / 2) return `the smallest circle has the radius ${BENCH.tool / 2}`; } else { p = tidy(flatOf(z, o.face, o.points!)); if (crossed(p)) return 'the outline crosses itself'; if (p.length < 6 || Math.abs(area(p)) < BENCH.tool ** 2) return 'the outline is too small for the tool'; if (Math.abs(convexes(p).reduce((n, q) => n + area(q), 0) - area(p)) > 1e-4 * Math.abs(area(p))) return 'the outline is too narrow in places for the tool'; }
  const corners: number[] = c ? [c[0] - c[2], c[1] - c[2], c[0] + c[2], c[1] + c[2]] : p!; for (let k = 0; k < corners.length; k += 2) { const q: Vec3 = [0, 0, 0]; q[i] = corners[k]!; q[j] = corners[k + 1]!; q[g.a] = z.at[g.a]; const lim = q.map((x, m) => clamp(x, z.at[m]! - z.size[m]! / 2, z.at[m]! + z.size[m]! / 2)) as Vec3; if (!reaches(z, lim)) return `the tool does not reach that far. It reaches ${BENCH.reach[0]} metre along the bench and ${BENCH.reach[1]} metres across it, from the middle`; }
  const through = o.do === 'outline' || o.depth >= T - 1e-4, deep = through ? T : o.depth; if (deep > BENCH.deep + 1e-6) return `the tool goes ${BENCH.deep} metres into a piece, and this is ${deep.toFixed(3)}`;
  const far = plane - g.s * (through ? T + 0.01 : deep), near = plane + g.s * 0.01; return { k: o.do === 'mill' ? 'mill' : 'edge', a: g.a, lo: Math.min(far, near), hi: Math.max(far, near), ...(c ? { c } : { p: p! }) };
}
/** An operation that finds its work done already. A list that was stopped can so be given to the bench once more. */
export const NOTHING = 'it would take nothing away from the piece';
const alike = (a: unknown, b: unknown): boolean => (typeof a === 'number' ? typeof b === 'number' && Math.abs(a - b) < 4e-5 : Array.isArray(a) ? Array.isArray(b) && a.length === b.length && a.every((x, i) => alike(x, b[i])) : a && typeof a === 'object' ? !!b && typeof b === 'object' && Object.keys(a).filter((k) => k !== 'grown').every((k) => alike((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k])) : a === b);
export function gridOf(p: Piece): Grid { const g = new Grid(p.size); for (const c of p.cuts) g.take(c); return g; }
/** What one operation makes of a piece, or why it cannot be done. The grid is that of the piece and is changed with it. */
export function worked(p: Piece, z: Zero, o: Operation, material: Material, grid = gridOf(p)): { out: Outcome; grid: Grid } | string {
  const [work, pass] = WORKABLE[material]!, cost = (path: number, passes: number, chips: number): { ms: number; joules: number } => ({ joules: Math.round(chips * work), ms: Math.round((BENCH.setting + Math.max((path * passes) / BENCH.feed, (chips * work) / BENCH.power)) * SECOND) });
  if (o.do === 'cut') {
    const k = WAY[o.axis], at = z.at[k] + (o.axis === 'width' ? z.size[k] / 2 - o.at : o.at - z.size[k] / 2), s = o.axis === 'width' ? -1 : 1, h = p.size[k] / 2; if (s * at > h - 1e-4) return NOTHING; if (!(at > -h + 0.005 && at < h - 0.005)) return 'there is not enough material on one side of that line';
    // Whatever lies towards the start, the bottom or the front stays on the bench.
    const side = (lo: number, hi: number): { size: Vec3; at: Vec3; piece: Piece } | undefined => { if (hi - lo < 0.004) return undefined; const size: Vec3 = [...p.size], mid: Vec3 = [0, 0, 0]; size[k] = hi - lo; mid[k] = (lo + hi) / 2; const r = settled(size, p.cuts.map((c) => moved(c, mid))); return r && r.worked.v > BENCH.least ? { size, at: add(mid, r.at), piece: { size: r.size, cuts: r.worked.cuts, v: r.worked.v, h: r.worked.h } } : undefined; };
    const [a, b] = s > 0 ? [side(-h, at), side(at + BENCH.kerf, h)] : [side(at, h), side(-h, at - BENCH.kerf)]; if (!a || !b) return 'there is not enough material on one side of that line';
    const ga = gridOf(a.piece), gb = gridOf(b.piece); if ((ga.pieces()[1] ?? 0) > 3 || (gb.pieces()[1] ?? 0) > 3) return 'the piece would fall into more than two'; const chips = Math.max(0, p.v - a.piece.v - b.piece.v), [i, j] = ACROSS[k];
    return { grid: ga, out: { piece: a.piece, at: a.at, rest: { piece: b.piece, at: b.at }, chips, lump: 0, ...cost(Math.max(p.size[i], p.size[j]), Math.ceil(Math.min(p.size[i], p.size[j]) / 0.05), chips) } };
  }
  if (p.cuts.length >= CUT_LIMITS.cuts) return `one piece takes at most ${CUT_LIMITS.cuts} operations`;
  const c = cutOf(z, o, grid); if (typeof c === 'string') return c; if (p.cuts.some((q) => alike(c, q))) return NOTHING; if (c.k !== 'line' && !(grid.take(c) > 0) && c.k !== 'mill') return NOTHING; if (!grid.left) return 'nothing would be left of the piece';
  const bits = grid.pieces(); if ((bits[1] ?? 0) > 3) return 'the piece would fall apart, or hang together by less than the tool can leave';
  const r = settled(p.size, [...p.cuts, c]); if (!r || r.worked.v < BENCH.least) return 'nothing would be left of the piece'; const gone = Math.max(0, p.v - r.worked.v); if (gone < 1e-9) return NOTHING; if (Math.abs(r.worked.v - grid.left) > 0.12 * Math.max(r.worked.v, grid.left) + 2e-6) return 'the piece would become too thin somewhere for the tool';
  let path = 0, passes = 1, chips = gone, lump = 0;
  if (c.k === 'line') path = lineLength(c.l); else if (c.k === 'mill' || c.k === 'edge') { const round = c.c ? 2 * Math.PI * c.c[2] : around(c.p!), T = Math.min(z.size[c.a], c.hi - c.lo - 0.01); passes = Math.ceil(T / pass); path = round; if (c.k === 'edge') { chips = Math.min(gone, round * BENCH.tool * T); lump = gone - chips; } } else path = (c.r.at(-1)![0] - c.r[0]![0]) * 2;
  const next: Piece = { size: r.size, cuts: r.worked.cuts, v: r.worked.v, h: r.worked.h }, tight = r.size.some((x, k) => x !== p.size[k]); return { grid: tight ? gridOf(next) : grid, out: { piece: next, at: r.at, chips, lump, ...cost(path, passes, chips), ...(o.do === 'engrave' && o.text ? { text: o.text } : {}) } };
}
/** What the whole list comes to, one step for every operation that finds something to do. */
export interface Plan { /** Cubic metres it began with. */ from: number; steps: { op: Operation; out: Outcome; hulls: Vec3[][]; rest?: Vec3[][] }[]; passed: number }
export function planOf(p: Piece, z: Zero, asked: Operation[], material: Material): Plan | string {
  let piece = p, at = z, grid: Grid | undefined; const plan: Plan = { from: p.v, steps: [], passed: 0 };
  for (const [i, op] of asked.entries()) {
    const x = worked(piece, at, op, material, grid); if (x === NOTHING) { if (asked.length === 1) return `operation 1: ${x}`; plan.passed++; grid = undefined; continue; } if (typeof x === 'string') return `operation ${i + 1}: ${x}`;
    piece = x.out.piece; grid = x.grid; at = { size: at.size, at: sub(at.at, x.out.at) }; plan.steps.push({ op, out: x.out, hulls: hulls(piece.size, piece.cuts), ...(x.out.rest ? { rest: hulls(x.out.rest.piece.size, x.out.rest.piece.cuts) } : {}) });
  }
  return plan.steps.length ? plan : 'none of the operations would take anything away from the piece';
}
